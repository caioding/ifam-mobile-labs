#!/bin/sh
# Sobe o Portal IFAM no Docker usando o IP atual do Mac na rede,
# para que o iPhone (Expo Go ou Safari) consiga acessar app e API.
# Rode de novo sempre que trocar de rede Wi-Fi (o IP muda).
set -e
cd "$(dirname "$0")"

IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
SEM_IP=""
if [ -z "$IP" ]; then
  IP=localhost
  SEM_IP=1
fi

# app.json com a API apontando para o IP do Mac (o original no repositório não é alterado)
mkdir -p .local
sed "s#\"apiBaseUrl\": *\"[^\"]*\"#\"apiBaseUrl\": \"http://$IP:8000\"#" \
  frontend-ifam/app.json > .local/app.json

# ID do projeto Expo (salvo em .local/eas-project-id; veja o README), necessário para o Expo Go
if [ -s .local/eas-project-id ]; then
  PID=$(cat .local/eas-project-id)
  sed -i '' "s#\"extra\": *{#\"extra\": { \"eas\": { \"projectId\": \"$PID\" },#" .local/app.json
fi
echo "HOST_IP=$IP" > .env

docker compose up -d --force-recreate

echo
echo "Aguardando o app ficar pronto..."
until curl -sf "http://localhost:8081/" >/dev/null 2>&1; do sleep 3; done

echo
echo "Pronto!"
echo "  No Mac (navegador):   http://localhost:8081"
echo "  No iPhone (Safari):   http://$IP:8081"
echo "  No iPhone (Expo Go):  exp://$IP:8081"
echo "  API / documentação:   http://$IP:8000/docs"

if [ -n "$SEM_IP" ]; then
  echo
  echo "  ATENÇÃO: o Mac não tem endereço IPv4 na rede atual, então o iPhone"
  echo "  não consegue acessar o app (o QR Code não foi gerado)."
  echo "  Conecte o Mac e o iPhone na mesma rede Wi-Fi comum e rode ./subir.sh de novo."
  echo "  Enquanto isso, o app funciona no navegador do Mac: http://localhost:8081"
  exit 0
fi

# QR Code para a Câmera do iPhone abrir direto no Expo Go
docker run --rm -v "$PWD/.local:/out" node:22-alpine \
  npx -y qrcode@1.5.4 -w 400 -o /out/qrcode-expo-go.png "exp://$IP:8081" >/dev/null 2>&1 \
  && open .local/qrcode-expo-go.png \
  && echo "  QR Code aberto na tela: aponte a Câmera do iPhone para ele."
