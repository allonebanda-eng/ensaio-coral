// Servidor simples, usado apenas para testar o site no seu computador.
// Em produção (GitHub Pages) este arquivo NÃO é usado: o site é só a pasta public/.
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Entrega tudo que está dentro de public/ (index.html, style.css, script.js, data, audio)
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Ensaio Coral rodando em http://localhost:${PORT}`);
});
