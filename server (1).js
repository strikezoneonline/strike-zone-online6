const path = require('path');
const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const jogadores = new Map();

// Entrega o jogo HTML que estiver dentro da pasta public.
app.use(express.static(path.join(__dirname, 'public')));

// Rota simples para verificar se o servidor está online.
app.get('/health', (req, res) => {
  res.json({ online: true, jogadores: jogadores.size });
});

function enviarEstado() {
  const estado = JSON.stringify({
    tipo: 'estado',
    jogadores: [...jogadores.values()]
  });

  for (const cliente of wss.clients) {
    if (cliente.readyState === WebSocket.OPEN) {
      cliente.send(estado);
    }
  }
}

wss.on('connection', (socket) => {
  const id = Math.random().toString(36).slice(2, 10);

  jogadores.set(id, {
    id,
    nome: 'Jogador',
    x: 0,
    y: 0,
    z: 20,
    rotacao: 0,
    vida: 100
  });

  socket.send(JSON.stringify({
    tipo: 'conectado',
    id
  }));

  socket.on('message', (dados) => {
    try {
      const mensagem = JSON.parse(dados.toString());
      const jogador = jogadores.get(id);

      if (!jogador) return;

      if (mensagem.tipo === 'entrar') {
        jogador.nome = String(mensagem.nome || 'Jogador')
          .trim()
          .slice(0, 16) || 'Jogador';
      }

      if (mensagem.tipo === 'movimento') {
        jogador.x = numeroSeguro(mensagem.x, jogador.x);
        jogador.y = numeroSeguro(mensagem.y, jogador.y);
        jogador.z = numeroSeguro(mensagem.z, jogador.z);
        jogador.rotacao = numeroSeguro(mensagem.rotacao, jogador.rotacao);
      }

      if (mensagem.tipo === 'vida') {
        jogador.vida = Math.max(0, Math.min(100,
          numeroSeguro(mensagem.vida, jogador.vida)
        ));
      }

      enviarEstado();
    } catch (erro) {
      console.log('Mensagem inválida:', erro.message);
    }
  });

  socket.on('close', () => {
    jogadores.delete(id);
    enviarEstado();
  });

  socket.on('error', (erro) => {
    console.log('Erro no WebSocket:', erro.message);
  });
});

function numeroSeguro(valor, valorAnterior) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : valorAnterior;
}

// Atualiza todos os jogadores 20 vezes por segundo.
setInterval(enviarEstado, 50);

const porta = Number(process.env.PORT) || 8080;

server.listen(porta, '0.0.0.0', () => {
  console.log(`Strike Zone online na porta ${porta}`);
});
