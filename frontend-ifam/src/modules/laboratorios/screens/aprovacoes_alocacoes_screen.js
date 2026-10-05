/**
 * RF-LAB05 — Aprovação de Alocações e Detecção de Conflitos.
 *
 * Painel do Administrador para analisar os pedidos de uso de laboratório, com
 * alerta visual automático de sobreposição de horário (RN04) e recusa
 * justificada (RN05).
 *
 * Consome `/api/v1/laboratorios/alocacoes` através do `laboratoriosService`,
 * que cai automaticamente num mock in-memory quando a API não está no ar.
 *
 * Quem decide o conflito é o servidor: a tela apenas desenha o que vem em
 * `conflito_detectado` / `conflitos` e respeita o 409 devolvido na aprovação.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { COLORS, RADIUS } from '../../../core/theme/colors';
import {
  aprovarAlocacao,
  isModoMock,
  listarAlocacoesPendentes,
  rejeitarAlocacao,
} from '../services/laboratoriosService';

const FILTROS = [
  { valor: 'Todos', rotulo: 'Todos os Pedidos' },
  { valor: 'Pontual', rotulo: 'Alocação Pontual' },
  { valor: 'Semestral', rotulo: 'Alocação Semestral' },
];

// Mesmo mínimo exigido pelo schema da API (RN05).
const MIN_JUSTIFICATIVA = 10;

// ==========================================
// --- HELPERS MULTIPLATAFORMA ---
// `alert`/`confirm` só existem na web; no Android/iOS é preciso usar `Alert`.
// ==========================================

function avisar(titulo, mensagem) {
  if (Platform.OS === 'web') {
    window.alert(mensagem ? `${titulo}\n\n${mensagem}` : titulo);
    return;
  }
  Alert.alert(titulo, mensagem);
}

function confirmar(titulo, mensagem, onConfirmar, textoConfirmar = 'Confirmar') {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${mensagem}`)) {
      onConfirmar();
    }
    return;
  }
  Alert.alert(titulo, mensagem, [
    { text: 'Cancelar', style: 'cancel' },
    { text: textoConfirmar, onPress: onConfirmar },
  ]);
}

/** `2026-08-28` (DATE do banco) -> `28/08/2026`. */
function formatarData(dataIso) {
  if (!dataIso) return '';
  const [ano, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}/${ano}`;
}

/**
 * Linha de agenda do card.
 * Uma alocação semestral se repete toda semana, por isso mostra o dia da
 * semana em vez de uma data única (ver a RN04 no back-end).
 */
function descreverAgenda(item) {
  if (item.tipo_alocacao === 'Semestral') {
    return `Todas as ${item.dia_semana}s (a partir de ${formatarData(item.data_reserva)})`;
  }
  return `${formatarData(item.data_reserva)} • ${item.dia_semana}`;
}

export default function AprovacoesAlocacoesScreen({ onBackToMenu }) {
  const [pedidos, setPedidos] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('Todos');

  // Estados de carregamento e erro da comunicação com a API
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState(null);
  const [modoMock, setModoMock] = useState(false);
  const [idEmProcessamento, setIdEmProcessamento] = useState(null);

  // Modal de Rejeição (Justificativa Obrigatória — RN05)
  const [modalRejeicaoVisible, setModalRejeicaoVisible] = useState(false);
  const [pedidoParaRejeitar, setPedidoParaRejeitar] = useState(null);
  const [justificativaTexto, setJustificativaTexto] = useState('');
  const [enviandoRejeicao, setEnviandoRejeicao] = useState(false);

  // ==========================================
  // --- CARREGAMENTO (Read) ---
  // O filtro por tipo é aplicado pela API (`tipo_alocacao`), não no cliente.
  // ==========================================

  const carregarPendentes = useCallback(
    async ({ silencioso = false } = {}) => {
      if (silencioso) {
        setAtualizando(true);
      } else {
        setCarregando(true);
      }
      setErroCarregamento(null);

      try {
        const filtros = filtroTipo === 'Todos' ? {} : { tipo_alocacao: filtroTipo };
        const dados = await listarAlocacoesPendentes(filtros);
        setPedidos(dados);
        setModoMock(isModoMock());
      } catch (erro) {
        setErroCarregamento(
          erro.mensagem ?? 'Não foi possível carregar a fila de aprovações.',
        );
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [filtroTipo],
  );

  useEffect(() => {
    carregarPendentes();
  }, [carregarPendentes]);

  const removerDaFila = (idAlocacao) => {
    setPedidos((lista) => lista.filter((item) => item.id_alocacao !== idAlocacao));
  };

  // ==========================================
  // --- APROVAÇÃO (RN04) ---
  // ==========================================

  const handleAprovar = (pedido) => {
    const executar = async () => {
      setIdEmProcessamento(pedido.id_alocacao);
      try {
        const resultado = await aprovarAlocacao(pedido.id_alocacao);
        removerDaFila(pedido.id_alocacao);
        setModoMock(isModoMock());
        avisar('✅ Aprovado', resultado.mensagem);
      } catch (erro) {
        // 409 = conflito de grade (RN04): a sala já está ocupada no horário.
        avisar(
          erro.status === 409 ? '⚠️ Conflito de horário' : 'Não foi possível aprovar',
          erro.mensagem ?? 'Tente novamente.',
        );
        if (erro.status === 409) {
          carregarPendentes({ silencioso: true });
        }
      } finally {
        setIdEmProcessamento(null);
      }
    };

    confirmar(
      'Confirmar Aprovação',
      `Aprovar a alocação do ${pedido.laboratorio.nome} para ${pedido.docente.nome} ` +
        `em ${descreverAgenda(pedido)} (${pedido.descricao_tempo})?`,
      executar,
      'Aprovar',
    );
  };

  // ==========================================
  // --- REJEIÇÃO (RN05) ---
  // ==========================================

  const abrirModalRejeicao = (pedido) => {
    setPedidoParaRejeitar(pedido);
    setJustificativaTexto('');
    setModalRejeicaoVisible(true);
  };

  const handleConfirmarRejeicao = async () => {
    const justificativa = justificativaTexto.trim();

    // A regra vale de verdade no servidor (422); aqui é só feedback imediato.
    if (justificativa.length < MIN_JUSTIFICATIVA) {
      avisar(
        'Justificativa obrigatória',
        `Descreva o motivo da recusa com pelo menos ${MIN_JUSTIFICATIVA} caracteres — ` +
          'ele é enviado ao solicitante (RN05).',
      );
      return;
    }

    setEnviandoRejeicao(true);
    try {
      const resultado = await rejeitarAlocacao(pedidoParaRejeitar.id_alocacao, justificativa);
      removerDaFila(pedidoParaRejeitar.id_alocacao);
      setModoMock(isModoMock());
      setModalRejeicaoVisible(false);
      avisar('🚫 Rejeitado', resultado.mensagem);
    } catch (erro) {
      avisar('Não foi possível rejeitar', erro.mensagem ?? 'Tente novamente.');
    } finally {
      setEnviandoRejeicao(false);
    }
  };

  // ==========================================
  // --- CARD DO PEDIDO ---
  // ==========================================

  const renderPedido = ({ item }) => {
    const processando = idEmProcessamento === item.id_alocacao;
    const bloqueios = (item.conflitos ?? []).filter((c) => c.bloqueia_aprovacao);
    const aprovacaoBloqueada = bloqueios.length > 0;

    return (
      <View style={[styles.card, styles.shadow, item.conflito_detectado && styles.cardEmConflito]}>
        {/* BADGES EM COLUNA (DESIGN SYSTEM V2) */}
        <View style={styles.badgesColumn}>
          <View style={styles.statusRow}>
            <View style={styles.badgePendente}>
              <Text style={styles.badgePendenteText}>● Aguardando Análise</Text>
            </View>
            <View style={styles.badgeTipo}>
              <Text style={styles.badgeTipoText}>{item.tipo_alocacao}</Text>
            </View>
          </View>

          {/* RN04 — alerta crítico vermelho, agora detalhando o concorrente */}
          {item.conflito_detectado && (
            <View style={styles.badgeConflito}>
              <Text style={styles.badgeConflitoText}>
                ⚠️ Alerta: Conflito de Horário no Lab
              </Text>
              {(item.conflitos ?? []).map((conflito) => (
                <Text key={conflito.id_alocacao} style={styles.conflitoDetalheText}>
                  {conflito.bloqueia_aprovacao ? '🔒' : '•'} {conflito.disciplina} —{' '}
                  {conflito.docente} ({conflito.curso_turma}) ·{' '}
                  {conflito.status_alocacao}
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* DADOS DO PEDIDO */}
        <Text style={styles.labNome}>{item.laboratorio.nome}</Text>
        <Text style={styles.blocoText}>📍 {item.laboratorio.bloco}</Text>

        <View style={styles.infoDivider} />

        <Text style={styles.infoLine}>
          👤 <Text style={styles.bold}>Docente:</Text> {item.docente.nome} (
          {item.docente.matricula})
        </Text>
        <Text style={styles.infoLine}>
          📚 <Text style={styles.bold}>Disciplina:</Text> {item.disciplina}
        </Text>
        <Text style={styles.infoLine}>
          🎓 <Text style={styles.bold}>Turma:</Text> {item.curso_turma} •{' '}
          {item.qtd_alunos_prevista} alunos
        </Text>
        <Text style={styles.infoLine}>
          ⏰ <Text style={styles.bold}>Horário:</Text> {descreverAgenda(item)} •{' '}
          {item.descricao_tempo}
        </Text>

        {/* Tags de Softwares */}
        {item.softwares_solicitados?.length > 0 && (
          <View style={styles.softwaresRow}>
            {item.softwares_solicitados.map((software) => (
              <View key={software} style={styles.softChip}>
                <Text style={styles.softChipText}>💾 {software}</Text>
              </View>
            ))}
          </View>
        )}

        {/* BOTÕES DE APROVAÇÃO / REJEIÇÃO */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.btnRejeitar}
            onPress={() => abrirModalRejeicao(item)}
            disabled={processando}
            activeOpacity={0.8}
          >
            <Text style={styles.btnRejeitarText}>Rejeitar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnAprovar, aprovacaoBloqueada && styles.btnAprovarBloqueado]}
            onPress={() => handleAprovar(item)}
            disabled={processando}
            activeOpacity={0.8}
          >
            {processando ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.btnAprovarText}>
                {aprovacaoBloqueada ? '🔒 Aprovar (em conflito)' : '✓ Aprovar Alocação'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {aprovacaoBloqueada && (
          <Text style={styles.avisoBloqueio}>
            A RN04 impede aprovar duas aulas na mesma sala, dia e horário.
          </Text>
        )}
      </View>
    );
  };

  // ==========================================
  // --- CONTEÚDO DA LISTA ---
  // ==========================================

  const renderConteudo = () => {
    if (carregando) {
      return (
        <View style={styles.estadoContainer}>
          <ActivityIndicator size="large" color={COLORS.greenIF} />
          <Text style={styles.estadoTexto}>Carregando solicitações...</Text>
        </View>
      );
    }

    if (erroCarregamento) {
      return (
        <View style={styles.estadoContainer}>
          <Text style={styles.estadoTituloErro}>Falha ao carregar</Text>
          <Text style={styles.estadoTexto}>{erroCarregamento}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => carregarPendentes()}>
            <Text style={styles.retryButtonText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <FlatList
        data={pedidos}
        keyExtractor={(item) => item.id_alocacao}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={renderPedido}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => carregarPendentes({ silencioso: true })}
            colors={[COLORS.greenIF]}
            tintColor={COLORS.greenIF}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>🎉</Text>
            <Text style={styles.emptyTitle}>Tudo em dia!</Text>
            <Text style={styles.emptySubtitle}>
              Não há solicitações de laboratório pendentes de análise
              {filtroTipo !== 'Todos' ? ` do tipo ${filtroTipo}.` : '.'}
            </Text>
          </View>
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.neutralFundo} />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBackToMenu} style={styles.backButton}>
          <Text style={styles.backButtonText}>◀ Menu de Laboratórios</Text>
        </TouchableOpacity>
        <View style={styles.headerRow}>
          <View style={styles.headerTexts}>
            <Text style={styles.headerTitle}>Aprovações de Labs</Text>
            <Text style={styles.headerSubtitle}>
              Análise de solicitações de alocação de salas
            </Text>
          </View>
          <View style={styles.pendentesBadge}>
            <Text style={styles.pendentesBadgeText}>{pedidos.length} Pendentes</Text>
          </View>
        </View>
      </View>

      {/* Aviso de modo offline (API indisponível ou mock ligado no app.json) */}
      {modoMock && (
        <View style={styles.mockBanner}>
          <Text style={styles.mockBannerText}>
            ⚠️ Servidor indisponível — exibindo dados locais de demonstração.
          </Text>
        </View>
      )}

      {/* FILTROS RÁPIDOS */}
      <View style={styles.filtrosRow}>
        {FILTROS.map((filtro) => (
          <TouchableOpacity
            key={filtro.valor}
            style={[styles.filtroBtn, filtroTipo === filtro.valor && styles.filtroBtnActive]}
            onPress={() => setFiltroTipo(filtro.valor)}
          >
            <Text
              style={[
                styles.filtroBtnText,
                filtroTipo === filtro.valor && styles.filtroBtnTextActive,
              ]}
            >
              {filtro.rotulo}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {renderConteudo()}

      {/* ========================================== */}
      {/* MODAL: JUSTIFICATIVA DE REJEIÇÃO (RN05) */}
      {/* ========================================== */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalRejeicaoVisible}
        onRequestClose={() => setModalRejeicaoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rejeitar Solicitação</Text>
              <TouchableOpacity onPress={() => setModalRejeicaoVisible(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalDesc}>
                Informe o motivo da rejeição para{' '}
                <Text style={styles.bold}>{pedidoParaRejeitar?.docente?.nome}</Text>. A
                justificativa é obrigatória e será enviada ao solicitante.
              </Text>

              <TextInput
                style={styles.justificativaInput}
                placeholder="Ex: Sala já reservada para manutenção preventiva ou conflito de grade..."
                placeholderTextColor={COLORS.neutralTexto}
                multiline
                numberOfLines={4}
                value={justificativaTexto}
                onChangeText={setJustificativaTexto}
                editable={!enviandoRejeicao}
              />

              <Text style={styles.contadorText}>
                {justificativaTexto.trim().length}/{MIN_JUSTIFICATIVA} caracteres mínimos
              </Text>

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={styles.btnCancelarModal}
                  onPress={() => setModalRejeicaoVisible(false)}
                  disabled={enviandoRejeicao}
                >
                  <Text style={styles.btnCancelarModalText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.btnConfirmarRejeicao}
                  onPress={handleConfirmarRejeicao}
                  disabled={enviandoRejeicao}
                >
                  {enviandoRejeicao ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.btnConfirmarRejeicaoText}>Confirmar Rejeição</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ==========================================
// --- ESTILOS DO COMPONENTE ---
// Paleta e raios vindos do Design System V2 (src/core/theme/colors.js).
// ==========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.neutralFundo,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  backButton: {
    marginBottom: 6,
  },
  backButtonText: {
    color: COLORS.greenIF,
    fontSize: 13,
    fontWeight: '600',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTexts: {
    flex: 1,
    paddingRight: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.neutralTexto,
  },
  pendentesBadge: {
    backgroundColor: COLORS.yellowLightBg,
    borderWidth: 1,
    borderColor: COLORS.yellowIF,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  pendentesBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#E65100',
  },

  mockBanner: {
    backgroundColor: COLORS.yellowLightBg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.yellowIF,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  mockBannerText: {
    fontSize: 11,
    color: '#E65100',
    fontWeight: '600',
  },

  filtrosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  filtroBtn: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.chip,
    marginRight: 8,
    marginBottom: 4,
  },
  filtroBtnActive: {
    backgroundColor: COLORS.greenIF,
    borderColor: COLORS.greenIF,
  },
  filtroBtnText: {
    fontSize: 12,
    color: COLORS.neutralTextoEscuro,
  },
  filtroBtnTextActive: {
    color: COLORS.white,
    fontWeight: 'bold',
  },

  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
  },
  cardEmConflito: {
    borderColor: COLORS.redAccent,
  },
  badgesColumn: {
    marginBottom: 8,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  badgePendente: {
    backgroundColor: COLORS.yellowLightBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgePendenteText: {
    color: '#E65100',
    fontSize: 11,
    fontWeight: 'bold',
  },
  badgeTipo: {
    backgroundColor: COLORS.blueLightBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeTipoText: {
    color: COLORS.blueIF,
    fontSize: 11,
    fontWeight: 'bold',
  },
  badgeConflito: {
    backgroundColor: COLORS.redLightBg,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 4,
    borderWidth: 1,
    borderColor: COLORS.redAccent,
  },
  badgeConflitoText: {
    color: COLORS.redAccent,
    fontSize: 11,
    fontWeight: 'bold',
  },
  conflitoDetalheText: {
    color: COLORS.redAccent,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },

  labNome: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
    marginTop: 2,
  },
  blocoText: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    marginBottom: 6,
  },
  infoDivider: {
    height: 1,
    backgroundColor: COLORS.neutralFundo,
    marginVertical: 8,
  },

  infoLine: {
    fontSize: 12,
    color: COLORS.neutralTextoEscuro,
    lineHeight: 18,
    marginBottom: 2,
  },
  bold: {
    fontWeight: 'bold',
    color: COLORS.black,
  },

  softwaresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    marginBottom: 12,
  },
  softChip: {
    backgroundColor: COLORS.neutralFundo,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 6,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
  },
  softChipText: {
    fontSize: 10,
    color: COLORS.neutralTextoEscuro,
  },

  actionRow: {
    flexDirection: 'row',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.neutralFundo,
  },
  btnRejeitar: {
    backgroundColor: COLORS.redLightBg,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  btnRejeitarText: {
    color: COLORS.redAccent,
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnAprovar: {
    flex: 1,
    backgroundColor: COLORS.greenIF,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnAprovarBloqueado: {
    backgroundColor: COLORS.neutralTexto,
  },
  btnAprovarText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  avisoBloqueio: {
    fontSize: 10,
    color: COLORS.redAccent,
    marginTop: 6,
  },

  // Estados de carregamento / erro
  estadoContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  estadoTexto: {
    fontSize: 13,
    color: COLORS.neutralTexto,
    textAlign: 'center',
    marginTop: 10,
  },
  estadoTituloErro: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.redAccent,
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: COLORS.greenIF,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.botao,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: 'bold',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralBorda,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  closeBtn: {
    fontSize: 18,
    color: COLORS.neutralTexto,
    fontWeight: 'bold',
    padding: 4,
  },
  modalBody: {
    padding: 16,
  },
  modalDesc: {
    fontSize: 13,
    color: COLORS.black,
    marginBottom: 10,
  },
  justificativaInput: {
    backgroundColor: COLORS.neutralFundo,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.botao,
    padding: 12,
    fontSize: 13,
    color: COLORS.black,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  contadorText: {
    fontSize: 11,
    color: COLORS.neutralTexto,
    marginTop: 6,
    marginBottom: 16,
    textAlign: 'right',
  },
  modalActionRow: {
    flexDirection: 'row',
  },
  btnCancelarModal: {
    flex: 1,
    backgroundColor: COLORS.neutralFundo,
    paddingVertical: 12,
    borderRadius: RADIUS.botao,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  btnCancelarModalText: {
    color: COLORS.black,
    fontSize: 13,
    fontWeight: '600',
  },
  btnConfirmarRejeicao: {
    flex: 1,
    backgroundColor: COLORS.redAccent,
    paddingVertical: 12,
    borderRadius: RADIUS.botao,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnConfirmarRejeicaoText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: 'bold',
  },

  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  emptySubtitle: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    textAlign: 'center',
    marginTop: 4,
  },

  shadow: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
    },
    android: {
      elevation: 2,
    },
  }),
});
