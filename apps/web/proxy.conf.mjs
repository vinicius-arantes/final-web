// API_URL permite apontar o front para outra instância do backend (ex.: testes E2E na porta 8001)
const target = process.env.API_URL ?? 'http://localhost:8000';

export default {
  '/api': { target, secure: false },
  '/media': { target, secure: false },
};
