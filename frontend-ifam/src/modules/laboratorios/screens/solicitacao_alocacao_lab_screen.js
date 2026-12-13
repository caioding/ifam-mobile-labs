/**
 * RF-LAB04 — Solicitação de Alocação de Laboratório.
 *
 * Equipe 15: Caio César e Nelson Thiago
 * Perfil: Solicitante (Professores e Servidores)
 *
 * Formulário oficial para agendamento de aulas práticas (pontuais ou semestrais),
 * com validação de capacidade máxima de máquinas, turnos, tempos de aula dinâmicos e softwares.
 *
 * Integra com a API RESTful (/api/v1/laboratorios/alocacoes) e possui fallback
 * automático para mock in-memory caso o servidor esteja desligado ou offline.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { COLORS, RADIUS } from '../../../core/theme/colors';
import {
  isModoMock,
  listarAlocacoesLab,
  listarGradesLab,
  listarSalasLab,
  solicitarAlocacaoLab,
} from '../services/laboratoriosService';

// Laboratórios de DEMONSTRAÇÃO: usados só quando a API está fora do ar (modo mock).
// Com a API no ar, a lista vem de GET /alocacoes/salas, com os UUIDs reais do banco
// (seq_05_database_schema.md: toda chave primária é UUID v4).
const LABORATORIOS_DEMO = [
  {
    id: 'lab-01-redes-infra-32maq',
    nome: 'Lab 01 - Redes e Infraestrutura',
    capacidade: 32,
    bloco: 'Bloco A - Sala 101',
    so: 'Dual Boot (Linux / Windows)',
  },
  {
    id: 'lab-02-dev-software-36maq',
    nome: 'Lab 02 - Desenvolvimento de Software',
    capacidade: 36,
    bloco: 'Bloco A - Sala 102',
    so: 'Linux Ubuntu',
  },
  {
    id: 'lab-03-cad-grafica-24maq',
    nome: 'Lab 03 - Computação Gráfica & CAD',
    capacidade: 24,
    bloco: 'Bloco B - Sala 201',
    so: 'Windows 11 Pro',
  },
  {
    id: 'lab-04-inf-geral-40maq',
    nome: 'Lab 04 - Informática Geral',
    capacidade: 40,
    bloco: 'Bloco B - Sala 202',
    so: 'Dual Boot',
  },
  {
    id: 'lab-05-hardware-maker-20maq',
    nome: 'Lab 05 - Hardware & Maker',
    capacidade: 20,
    bloco: 'Bloco C - Sala 301',
    so: 'Linux Debian',
  },
];

// Grade de horários de DEMONSTRAÇÃO, por turno: usada só em modo mock.
// Com a API no ar, a grade vem de GET /alocacoes/grades, com os UUIDs reais do banco.
const GRADE_DEMO = {
  Matutino: [
    { id: 'mat-1-2', label: '1º e 2º Tempo (07:30 - 09:10)' },
    { id: 'mat-3-4', label: '3º e 4º Tempo (09:30 - 11:10)' },
    { id: 'mat-5',   label: '5º Tempo (11:10 - 12:00)' },
  ],
  Vespertino: [
    { id: 'vesp-1-2', label: '1º e 2º Tempo (13:30 - 15:10)' },
    { id: 'vesp-3-4', label: '3º e 4º Tempo (15:30 - 17:10)' },
    { id: 'vesp-5',   label: '5º Tempo (17:10 - 18:00)' },
  ],
  Noturno: [
    { id: 'not-1-2', label: '1º e 2º Tempo (18:30 - 20:10)' },
    { id: 'not-3-4', label: '3º e 4º Tempo (20:20 - 22:00)' },
  ],
};

const SOFTWARES_DISPONIVEIS = [
  'VS Code',
  'Cisco Packet Tracer',
  'AutoCAD',
  'Docker',
  'Python 3.12',
  'PostgreSQL',
  'Wireshark',
  'Blender',
  'Android Studio',
  'Git / GitHub',
];

function obterDataHojeIso() {
  const hoje = new Date();
  const aaaa = hoje.getFullYear();
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  const dd = String(hoje.getDate()).padStart(2, '0');
  return `${aaaa}-${mm}-${dd}`;
}

const DIAS_DA_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

// Dia da semana de uma data AAAA-MM-DD (ex.: "Terça-feira"), ou null se a data
// for inválida. Usa o horário local para não cair no dia anterior por fuso.
function obterDiaDaSemana(dataIso) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dataIso || '').trim());
  if (!partes) {
    return null;
  }
  const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) {
    return null;
  }
  return DIAS_DA_SEMANA[data.getDay()];
}

// Converte a resposta de GET /alocacoes/salas para o formato dos cards da tela.
function mapearLaboratorios(salas) {
  return salas.map((sala) => ({
    id: sala.id_laboratorio,
    nome: sala.nome_laboratorio,
    capacidade: sala.capacidade_maquinas,
    bloco: `${sala.bloco} - Sala ${sala.sala_numero}`,
    so: sala.sistema_operacional,
  }));
}

// Agrupa a resposta de GET /alocacoes/grades por turno, em ordem de horário.
function agruparGradesPorTurno(grades) {
  const porTurno = { Matutino: [], Vespertino: [], Noturno: [] };
  [...grades]
    .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
    .forEach((grade) => {
      if (!porTurno[grade.turno]) {
        porTurno[grade.turno] = [];
      }
      porTurno[grade.turno].push({ id: grade.id_grade_horario, label: grade.descricao_tempo });
    });
  return porTurno;
}

export default function SolicitacaoAlocacaoLabScreen({ onBackToMenu, onSalvarSucesso }) {
  // Laboratórios e grade carregados da API (UUIDs reais); vazios até carregar.
  const [laboratorios, setLaboratorios] = useState([]);
  const [gradePorTurno, setGradePorTurno] = useState({});
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [labSelecionado, setLabSelecionado] = useState(null);
  const [tipoAlocacao, setTipoAlocacao] = useState('Pontual'); // 'Pontual' | 'Semestral'
  const [dataReserva, setDataReserva] = useState(obterDataHojeIso());
  
  // Turno e horários dinâmicos
  const [turno, setTurno] = useState('Matutino');
  const [temposSelecionados, setTemposSelecionados] = useState([]);

  const [disciplina, setDisciplina] = useState('');
  const [cursoTurma, setCursoTurma] = useState('');
  const [qtdAlunos, setQtdAlunos] = useState('');
  const [softwaresSelecionados, setSoftwaresSelecionados] = useState(['VS Code']);
  const [justificativa, setJustificativa] = useState('');

  // Estados de feedback e modais visuais (funcionam em Web, iOS e Android)
  const [enviando, setEnviando] = useState(false);
  const [modoMock, setModoMock] = useState(isModoMock());
  const [modalSucesso, setModalSucesso] = useState(null); // guarda o objeto criado
  const [mensagemErro, setMensagemErro] = useState(null);
  const [alocacoesSalvas, setAlocacoesSalvas] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(false);

  const carregarAlocacoes = useCallback(async () => {
    setCarregandoLista(true);
    try {
      const lista = await listarAlocacoesLab();
      setAlocacoesSalvas(Array.isArray(lista) ? lista : []);
      setModoMock(isModoMock());
    } catch (e) {
      // Silencioso: apenas mantém a lista atual se falhar
    } finally {
      setCarregandoLista(false);
    }
  }, []);

  useEffect(() => {
    carregarAlocacoes();
  }, [carregarAlocacoes]);

  // Busca laboratórios e grade na API. Em modo mock os services devolvem `null`
  // e a tela usa as listas de demonstração.
  const carregarCatalogo = useCallback(async () => {
    setCarregandoCatalogo(true);
    try {
      const [salas, grades] = await Promise.all([listarSalasLab(), listarGradesLab()]);
      const labs = salas ? mapearLaboratorios(salas) : LABORATORIOS_DEMO;
      const porTurno = grades ? agruparGradesPorTurno(grades) : GRADE_DEMO;
      setLaboratorios(labs);
      setGradePorTurno(porTurno);
      setLabSelecionado((atual) => atual ?? labs[0]?.id ?? null);
      setTemposSelecionados((atuais) =>
        atuais.length > 0 || !porTurno.Matutino?.[0] ? atuais : [porTurno.Matutino[0].label],
      );
      setModoMock(isModoMock());
    } catch (erro) {
      setMensagemErro(
        erro?.mensagem || 'Não foi possível carregar os laboratórios e horários do servidor.',
      );
    } finally {
      setCarregandoCatalogo(false);
    }
  }, []);

  useEffect(() => {
    carregarCatalogo();
  }, [carregarCatalogo]);

  // Troca de turno com atualização automática dos horários disponíveis
  const handleTrocarTurno = (novoTurno) => {
    setTurno(novoTurno);
    const temposDoTurno = gradePorTurno[novoTurno] || [];
    if (temposDoTurno.length > 0) {
      setTemposSelecionados([temposDoTurno[0].label]);
    } else {
      setTemposSelecionados([]);
    }
  };

  const toggleTempo = (tempoLabel) => {
    if (temposSelecionados.includes(tempoLabel)) {
      if (temposSelecionados.length > 1) {
        setTemposSelecionados(temposSelecionados.filter((t) => t !== tempoLabel));
      }
    } else {
      setTemposSelecionados([...temposSelecionados, tempoLabel]);
    }
  };

  const toggleSoftware = (soft) => {
    if (softwaresSelecionados.includes(soft)) {
      setSoftwaresSelecionados(softwaresSelecionados.filter((s) => s !== soft));
    } else {
      setSoftwaresSelecionados([...softwaresSelecionados, soft]);
    }
  };

  const handleSubmeter = async () => {
    setMensagemErro(null);

    if (!disciplina.trim()) {
      setMensagemErro('Por favor, informe o nome da Disciplina acadêmica.');
      return;
    }

    if (!cursoTurma.trim()) {
      setMensagemErro('Por favor, informe o Curso e a Turma solicitante.');
      return;
    }

    const labAtual = laboratorios.find((l) => l.id === labSelecionado) || laboratorios[0];
    if (!labAtual) {
      setMensagemErro('Os laboratórios ainda não foram carregados. Aguarde e tente de novo.');
      return;
    }

    // Cada tempo marcado vira uma alocação própria: no banco (seq_05) e na API
    // (seq_06 §3.5) cada pedido tem um único id_grade_horario.
    const temposDoTurno = gradePorTurno[turno] || [];
    const temposEscolhidos = temposDoTurno.filter((t) => temposSelecionados.includes(t.label));
    if (temposEscolhidos.length === 0) {
      setMensagemErro(`Marque ao menos um tempo de aula do turno ${turno}.`);
      return;
    }

    const diaSemana = obterDiaDaSemana(dataReserva);
    if (!diaSemana) {
      setMensagemErro('Data inválida. Use o formato AAAA-MM-DD, por exemplo 2026-12-08.');
      return;
    }

    const qtdAlunosInt = parseInt(qtdAlunos, 10) || 0;

    // Regra de Validação de Capacidade de Máquinas (Destaque da Apresentação)
    if (qtdAlunosInt > labAtual.capacidade) {
      setMensagemErro(
        `Capacidade Excedida: A turma tem ${qtdAlunosInt} alunos, mas o ${labAtual.nome} possui apenas ${labAtual.capacidade} máquinas.\nEscolha um laboratório maior ou divida a turma.`,
      );
      return;
    }

    setEnviando(true);

    const payloadBase = {
      id_laboratorio: labAtual.id,
      data_reserva: dataReserva,
      dia_semana: diaSemana,
      disciplina: disciplina.trim(),
      curso_turma: cursoTurma.trim(),
      qtd_alunos_prevista: qtdAlunosInt > 0 ? qtdAlunosInt : 25,
      tipo_alocacao: tipoAlocacao,
      softwares_solicitados: softwaresSelecionados.join(', '),
      laboratorio_nome: labAtual.nome,
      turno: turno,
    };

    // Envia um pedido por tempo, em sequência, guardando os protocolos criados.
    const protocolos = [];
    try {
      for (const tempo of temposEscolhidos) {
        const resposta = await solicitarAlocacaoLab({
          ...payloadBase,
          id_grade_horario: tempo.id,
          horario: `${turno} (${tempo.label})`,
          descricao_tempo: tempo.label,
        });
        protocolos.push(resposta.id_alocacao || `ALOC-${Date.now().toString().slice(-6)}`);
      }
      setModoMock(isModoMock());

      // Abre o modal visual de confirmação na tela
      setModalSucesso({
        protocolos,
        laboratorio: labAtual.nome,
        capacidade: labAtual.capacidade,
        disciplina: disciplina.trim(),
        cursoTurma: cursoTurma.trim(),
        dataReserva: dataReserva,
        diaSemana: diaSemana,
        turno: turno,
        horario: temposEscolhidos.map((t) => t.label).join(', '),
        qtdAlunos: qtdAlunosInt > 0 ? qtdAlunosInt : 25,
        tipo: tipoAlocacao,
        softwares: softwaresSelecionados.join(', '),
        status: 'Pendente',
      });
    } catch (erro) {
      const motivo = erro?.mensagem || erro?.message || 'Falha ao conectar com o servidor.';
      setMensagemErro(
        protocolos.length > 0
          ? `${protocolos.length} de ${temposEscolhidos.length} tempos foram registrados; os demais falharam: ${motivo}`
          : motivo,
      );
    } finally {
      await carregarAlocacoes();
      setEnviando(false);
    }
  };

  const handleLimparParaNovo = () => {
    setModalSucesso(null);
    setDisciplina('');
    setCursoTurma('');
    setQtdAlunos('');
    setJustificativa('');
    setMensagemErro(null);
  };

  const labAtual = laboratorios.find((l) => l.id === labSelecionado) || laboratorios[0];
  const temposAtuais = gradePorTurno[turno] || [];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.neutralFundo} />

      {/* HEADER */}
      <View style={styles.header}>
        {onBackToMenu && (
          <TouchableOpacity onPress={onBackToMenu} style={styles.backButton}>
            <Text style={styles.backButtonText}>◀ Menu de Laboratórios</Text>
          </TouchableOpacity>
        )}
        <View style={styles.headerTitleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Solicitar Alocação de Lab</Text>
            <Text style={styles.headerSubtitle}>
              RF-LAB04 • Agendamento Oficial de Aulas Práticas
            </Text>
          </View>
          <View style={styles.perfilBadge}>
            <Text style={styles.perfilBadgeText}>Solicitante</Text>
          </View>
        </View>
      </View>

      {/* BANNER OFFLINE / MOCK */}
      {modoMock && (
        <View style={styles.mockBanner}>
          <Text style={styles.mockBannerText}>
            ⚡ Demonstração Ativa — modo com fallback local e validações de regras de negócio.
          </Text>
        </View>
      )}

      {/* BANNER DE ERRO / AVISO */}
      {mensagemErro && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerTitle}>⚠️ Atenção</Text>
          <Text style={styles.errorBannerText}>{mensagemErro}</Text>
          <TouchableOpacity onPress={() => setMensagemErro(null)} style={styles.errorBannerBtn}>
            <Text style={styles.errorBannerBtnText}>Entendido</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* TIPO DE ALOCAÇÃO (PONTUAL OU SEMESTRAL) */}
        <View style={styles.tipoAlocacaoRow}>
          <TouchableOpacity
            style={[styles.tipoBtn, tipoAlocacao === 'Pontual' && styles.tipoBtnActive]}
            onPress={() => setTipoAlocacao('Pontual')}
          >
            <Text style={[styles.tipoBtnText, tipoAlocacao === 'Pontual' && styles.tipoBtnTextActive]}>
              📅 Aula Pontual / Reposição
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tipoBtn, tipoAlocacao === 'Semestral' && styles.tipoBtnActive]}
            onPress={() => setTipoAlocacao('Semestral')}
          >
            <Text style={[styles.tipoBtnText, tipoAlocacao === 'Semestral' && styles.tipoBtnTextActive]}>
              🗓️ Semestral Recorrente
            </Text>
          </TouchableOpacity>
        </View>

        {/* 1. SELEÇÃO DO LABORATÓRIO */}
        <Text style={styles.sectionTitle}>1. Escolha o Laboratório *</Text>
        <View style={styles.labOptionsContainer}>
          {carregandoCatalogo && laboratorios.length === 0 && (
            <ActivityIndicator color={COLORS.blueIF} style={{ marginVertical: 16 }} />
          )}
          {laboratorios.map((lab) => {
            const isSelected = labSelecionado === lab.id;
            return (
              <TouchableOpacity
                key={lab.id}
                style={[styles.labRadioCard, isSelected && styles.labRadioCardActive]}
                onPress={() => setLabSelecionado(lab.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                  {isSelected && <View style={styles.radioInnerDot} />}
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.labRadioTitle, isSelected && styles.labRadioTitleActive]}>
                    {lab.nome}
                  </Text>
                  <Text style={styles.labRadioCap}>
                    {lab.bloco} • Capacidade:{' '}
                    <Text style={styles.bold}>{lab.capacidade} máquinas</Text>
                  </Text>
                  <Text style={styles.labRadioSo}>SO: {lab.so}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 2. DATA E TURNO DINÂMICO */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>2. Data e Turno *</Text>
        <View style={styles.rowInputs}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.fieldLabel}>Data prevista (AAAA-MM-DD):</Text>
            <TextInput
              style={styles.textInput}
              value={dataReserva}
              onChangeText={setDataReserva}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={COLORS.neutralTexto}
            />
            <Text style={[styles.fieldLabel, { marginTop: 4, marginBottom: 0 }]}>
              {obterDiaDaSemana(dataReserva) || 'Data inválida'}
            </Text>
          </View>

          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={styles.fieldLabel}>Turno (Troca os horários abaixo):</Text>
            <View style={styles.turnoMiniSelector}>
              {['Matutino', 'Vespertino', 'Noturno'].map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.turnoMiniBtn, turno === t && styles.turnoMiniBtnActive]}
                  onPress={() => handleTrocarTurno(t)}
                >
                  <Text style={[styles.turnoMiniBtnText, turno === t && styles.turnoMiniBtnTextActive]}>
                    {t.substring(0, 3)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* 3. TEMPOS DE AULA (DINÂMICOS CONFORME O TURNO SELECIONADO) */}
        <View style={styles.temposHeaderRow}>
          <Text style={styles.sectionTitle}>3. Tempos de Aula ({turno}) *</Text>
          <Text style={styles.temposTurnoHint}>Horários do turno {turno}</Text>
        </View>
        {temposAtuais.map((tempo) => {
          const isSelected = temposSelecionados.includes(tempo.label);
          return (
            <TouchableOpacity
              key={tempo.id}
              style={[styles.tempoCheckCard, isSelected && styles.tempoCheckCardActive]}
              onPress={() => toggleTempo(tempo.label)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tempoCheckIcon, isSelected && styles.tempoCheckIconActive]}>
                {isSelected ? '☑' : '☐'}
              </Text>
              <Text style={[styles.tempoCheckLabel, isSelected && styles.tempoCheckLabelActive]}>
                {tempo.label}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* 4. DADOS ACADÊMICOS */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>4. Dados Acadêmicos *</Text>
        <Text style={styles.fieldLabel}>Nome da Disciplina:</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Ex: Sistemas Distribuídos e Mobile"
          placeholderTextColor={COLORS.neutralTexto}
          value={disciplina}
          onChangeText={setDisciplina}
        />

        <View style={[styles.rowInputs, { marginTop: 10 }]}>
          <View style={{ flex: 2, marginRight: 8 }}>
            <Text style={styles.fieldLabel}>Curso / Turma:</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ex: TADS 4º Período"
              placeholderTextColor={COLORS.neutralTexto}
              value={cursoTurma}
              onChangeText={setCursoTurma}
            />
          </View>

          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={styles.fieldLabel}>
              Qtd. Alunos <Text style={{ fontSize: 10 }}>(Máx: {labAtual?.capacidade ?? '–'})</Text>:
            </Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ex: 28"
              placeholderTextColor={COLORS.neutralTexto}
              keyboardType="numeric"
              value={qtdAlunos}
              onChangeText={setQtdAlunos}
            />
          </View>
        </View>

        {/* 5. SOFTWARES NECESSÁRIOS */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
          5. Softwares Necessários para a Aula:
        </Text>
        <View style={styles.softChipsRow}>
          {SOFTWARES_DISPONIVEIS.map((soft) => {
            const isSelected = softwaresSelecionados.includes(soft);
            return (
              <TouchableOpacity
                key={soft}
                style={[styles.softChip, isSelected && styles.softChipActive]}
                onPress={() => toggleSoftware(soft)}
              >
                <Text style={[styles.softChipText, isSelected && styles.softChipTextActive]}>
                  {isSelected ? '✓ ' : '+ '} {soft}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 6. JUSTIFICATIVA / OBSERVAÇÕES */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
          6. Justificativa / Observações (Opcional):
        </Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          placeholder="Detalhes adicionais sobre a prática (ex: projetor, internet liberada, instalação prévia)..."
          placeholderTextColor={COLORS.neutralTexto}
          multiline
          numberOfLines={3}
          value={justificativa}
          onChangeText={setJustificativa}
        />

        {/* BOX INFORMATIVO DE REGRAS */}
        <View style={styles.infoBox}>
          <Text style={styles.infoBoxText}>
            ℹ️ <Text style={styles.bold}>Aviso Institucional (RN04):</Text> As solicitações entram com
            status <Text style={styles.bold}>Pendente</Text> e são analisadas pela Coordenação de TI
            para prevenção automática de conflitos de horário.
          </Text>
        </View>

        {/* BOTÃO DE SUBMISSÃO */}
        <TouchableOpacity
          style={[styles.btnSubmeter, enviando && styles.btnSubmeterDisabled]}
          onPress={handleSubmeter}
          disabled={enviando}
          activeOpacity={0.8}
        >
          {enviando ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.btnSubmeterText}>Enviar Solicitação de Alocação</Text>
          )}
        </TouchableOpacity>

        {/* LISTA AO VIVO DAS SOLICITAÇÕES NO BANCO (PROVA VISUAL DA PERSISTÊNCIA) */}
        <View style={styles.dbSection}>
          <View style={styles.dbHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dbSectionTitle}>
                📋 Solicitações Registradas ({alocacoesSalvas.length})
              </Text>
              <Text style={styles.dbSectionSubtitle}>
                {modoMock
                  ? 'Fonte: Mock em Memória (API offline)'
                  : 'Fonte: Banco de Dados via API FastAPI (GET /alocacoes)'}
              </Text>
            </View>
            <TouchableOpacity style={styles.dbRefreshBtn} onPress={carregarAlocacoes}>
              <Text style={styles.dbRefreshBtnText}>
                {carregandoLista ? '...' : '🔄 Atualizar'}
              </Text>
            </TouchableOpacity>
          </View>

          {alocacoesSalvas.length === 0 ? (
            <Text style={styles.dbEmptyText}>
              Nenhuma solicitação cadastrada ainda. Envie o formulário acima!
            </Text>
          ) : (
            alocacoesSalvas.slice(0, 5).map((item) => {
              const nomeLab =
                item.laboratorio?.nome ||
                laboratorios.find((l) => l.id === item.id_laboratorio)?.nome ||
                item.id_laboratorio;
              return (
                <View key={item.id_alocacao} style={styles.dbCard}>
                  <View style={styles.dbCardTop}>
                    <Text style={styles.dbCardTitle}>{item.disciplina}</Text>
                    <View style={styles.statusPendenteBadge}>
                      <Text style={styles.statusPendenteText}>{item.status_alocacao}</Text>
                    </View>
                  </View>
                  <Text style={styles.dbCardMeta}>
                    {nomeLab} • {item.curso_turma} ({item.qtd_alunos_prevista} alunos)
                  </Text>
                  <Text style={styles.dbCardId}>
                    Data: {item.data_reserva} • Tipo: {item.tipo_alocacao} • ID: {item.id_alocacao}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL VISUAL DE SUCESSO (DESTAQUE DA APRESENTAÇÃO)       */}
      {/* ======================================================== */}
      <Modal visible={modalSucesso !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.successIconCircle}>
              <Text style={styles.successIconText}>✓</Text>
            </View>

            <Text style={styles.modalTitle}>Solicitação Enviada!</Text>
            <Text style={styles.modalSubtitle}>
              Seu agendamento foi registrado com sucesso e encaminhado para análise.
            </Text>

            <View style={styles.modalSummaryBox}>
              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>
                  {modalSucesso?.protocolos?.length > 1 ? 'Protocolos:' : 'Protocolo:'}
                </Text>
                <Text style={styles.summaryValueBold}>{modalSucesso?.protocolos?.join('\n\n')}</Text>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Status:</Text>
                <View style={styles.statusPendenteBadge}>
                  <Text style={styles.statusPendenteText}>⏳ Pendente de Aprovação</Text>
                </View>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Laboratório:</Text>
                <Text style={styles.summaryValue}>{modalSucesso?.laboratorio}</Text>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Data / Turno:</Text>
                <Text style={styles.summaryValue}>
                  {modalSucesso?.dataReserva} ({modalSucesso?.diaSemana}) • {modalSucesso?.turno}
                </Text>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Tempos:</Text>
                <Text style={styles.summaryValue}>
                  {modalSucesso?.horario?.split(', ').join('\n')}
                </Text>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Disciplina:</Text>
                <Text style={styles.summaryValue}>{modalSucesso?.disciplina}</Text>
              </View>

              <View style={styles.modalSummaryRow}>
                <Text style={styles.summaryLabel}>Turma / Alunos:</Text>
                <Text style={styles.summaryValue}>
                  {modalSucesso?.cursoTurma} ({modalSucesso?.qtdAlunos} alunos)
                </Text>
              </View>

              {modalSucesso?.softwares ? (
                <View style={[styles.modalSummaryRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.summaryLabel}>Softwares:</Text>
                  <Text style={styles.summaryValueSmall}>{modalSucesso?.softwares}</Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity style={styles.modalCloseBtn} onPress={handleLimparParaNovo}>
              <Text style={styles.modalCloseBtnText}>Fazer Nova Solicitação</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.neutralFundo,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 14 : 10,
    paddingBottom: 10,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralBorda,
  },
  backButton: {
    marginBottom: 6,
  },
  backButtonText: {
    color: COLORS.greenIF,
    fontSize: 13,
    fontWeight: '600',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.neutralTexto,
    marginTop: 2,
  },
  perfilBadge: {
    backgroundColor: COLORS.blueLightBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.blueIF,
  },
  perfilBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.blueIF,
  },
  mockBanner: {
    backgroundColor: COLORS.yellowLightBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.yellowIF,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  mockBannerText: {
    fontSize: 12,
    color: '#8A6D3B',
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 5,
    borderLeftColor: COLORS.redAccent,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    borderRadius: RADIUS.botao,
  },
  errorBannerTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.redAccent,
    marginBottom: 2,
  },
  errorBannerText: {
    fontSize: 12,
    color: '#B71C1C',
    lineHeight: 17,
  },
  errorBannerBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: COLORS.redAccent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  errorBannerBtnText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },
  tipoAlocacaoRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.botao,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    padding: 3,
    marginBottom: 16,
  },
  tipoBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: RADIUS.botao - 2,
  },
  tipoBtnActive: {
    backgroundColor: COLORS.blueIF,
  },
  tipoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.neutralTexto,
  },
  tipoBtnTextActive: {
    color: COLORS.white,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.neutralTextoEscuro,
    marginBottom: 8,
  },
  temposHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 4,
  },
  temposTurnoHint: {
    fontSize: 11,
    color: COLORS.blueIF,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    marginBottom: 4,
  },
  labOptionsContainer: {
    gap: 8,
  },
  labRadioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.card,
    padding: 12,
  },
  labRadioCardActive: {
    borderColor: COLORS.blueIF,
    backgroundColor: COLORS.blueLightBg,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.neutralBorda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: COLORS.blueIF,
  },
  radioInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.blueIF,
  },
  labRadioTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.neutralTextoEscuro,
  },
  labRadioTitleActive: {
    color: COLORS.blueIF,
    fontWeight: 'bold',
  },
  labRadioCap: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    marginTop: 2,
  },
  labRadioSo: {
    fontSize: 11,
    color: COLORS.neutralTexto,
    marginTop: 1,
    fontStyle: 'italic',
  },
  bold: {
    fontWeight: 'bold',
  },
  rowInputs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.botao,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.neutralTextoEscuro,
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  turnoMiniSelector: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.botao,
    overflow: 'hidden',
  },
  turnoMiniBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
  turnoMiniBtnActive: {
    backgroundColor: COLORS.blueIF,
  },
  turnoMiniBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.neutralTexto,
  },
  turnoMiniBtnTextActive: {
    color: COLORS.white,
  },
  tempoCheckCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.botao,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  tempoCheckCardActive: {
    borderColor: COLORS.blueIF,
    backgroundColor: COLORS.blueLightBg,
  },
  tempoCheckIcon: {
    fontSize: 16,
    color: COLORS.neutralTexto,
    marginRight: 10,
  },
  tempoCheckIconActive: {
    color: COLORS.blueIF,
    fontWeight: 'bold',
  },
  tempoCheckLabel: {
    fontSize: 13,
    color: COLORS.neutralTextoEscuro,
  },
  tempoCheckLabelActive: {
    color: COLORS.blueIF,
    fontWeight: '600',
  },
  softChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  softChip: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.chip,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  softChipActive: {
    backgroundColor: COLORS.blueIF,
    borderColor: COLORS.blueIF,
  },
  softChipText: {
    fontSize: 12,
    color: COLORS.neutralTextoEscuro,
    fontWeight: '500',
  },
  softChipTextActive: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  infoBox: {
    backgroundColor: COLORS.blueLightBg,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.blueIF,
    borderRadius: RADIUS.botao,
    padding: 12,
    marginTop: 18,
    marginBottom: 16,
  },
  infoBoxText: {
    fontSize: 12,
    color: '#0D47A1',
    lineHeight: 18,
  },
  btnSubmeter: {
    backgroundColor: COLORS.greenIF,
    borderRadius: RADIUS.botao,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  btnSubmeterDisabled: {
    opacity: 0.7,
  },
  btnSubmeterText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: 'bold',
  },

  // Modal de Sucesso
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 450,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    borderWidth: 3,
    borderColor: COLORS.greenIF,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successIconText: {
    fontSize: 32,
    color: COLORS.greenIF,
    fontWeight: 'bold',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.black,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  modalSummaryBox: {
    width: '100%',
    backgroundColor: COLORS.neutralFundo,
    borderRadius: RADIUS.botao,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    marginBottom: 20,
  },
  modalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 12,
    color: COLORS.black,
    fontWeight: '500',
    textAlign: 'right',
    maxWidth: '65%',
  },
  summaryValueBold: {
    fontSize: 12,
    color: COLORS.blueIF,
    fontWeight: 'bold',
    textAlign: 'right',
    maxWidth: '65%',
    flexShrink: 1,
  },
  summaryValueSmall: {
    fontSize: 11,
    color: COLORS.neutralTextoEscuro,
    textAlign: 'right',
    maxWidth: '65%',
  },
  statusPendenteBadge: {
    backgroundColor: COLORS.yellowLightBg,
    borderWidth: 1,
    borderColor: COLORS.yellowIF,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusPendenteText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#E65100',
  },
  modalCloseBtn: {
    width: '100%',
    backgroundColor: COLORS.blueIF,
    paddingVertical: 12,
    borderRadius: RADIUS.botao,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Seção de registros do banco de dados
  dbSection: {
    marginTop: 28,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.neutralBorda,
  },
  dbHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dbSectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.neutralTextoEscuro,
  },
  dbSectionSubtitle: {
    fontSize: 11,
    color: COLORS.neutralTexto,
    marginTop: 2,
  },
  dbRefreshBtn: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.blueIF,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dbRefreshBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.blueIF,
  },
  dbEmptyText: {
    fontSize: 12,
    color: COLORS.neutralTexto,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 16,
  },
  dbCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralBorda,
    borderRadius: RADIUS.botao,
    padding: 12,
    marginBottom: 8,
  },
  dbCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  dbCardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.black,
    flex: 1,
    marginRight: 8,
  },
  dbCardMeta: {
    fontSize: 12,
    color: COLORS.neutralTextoEscuro,
    marginBottom: 2,
  },
  dbCardId: {
    fontSize: 10,
    color: COLORS.neutralTexto,
  },
});
