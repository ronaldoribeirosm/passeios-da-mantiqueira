# Deploy — Passeios da Mantiqueira
## Oracle Cloud (AMD Micro — Always Free)

---

## Onde estamos agora

- [x] Conta Oracle Cloud criada
- [x] VM AMD Micro criada (Always Free)
- [ ] Conectar via SSH
- [ ] Instalar dependências no servidor
- [ ] Subir o projeto
- [ ] Configurar Nginx
- [ ] SSL (se tiver domínio)
- [ ] CI/CD automático com GitHub Actions

---

## Especificações da VM

| Item | Valor |
|------|-------|
| Shape | VM.Standard.E2.1.Micro |
| RAM | 1 GB |
| CPU | 1/8 OCPU AMD |
| Storage | 50 GB |
| Custo | R$ 0,00 (Always Free) |
| OS | Ubuntu 22.04 LTS |

---

## ETAPA 1 — Conectar via SSH

### No Windows (PowerShell)

```powershell
# 1. Ajusta permissão da key (obrigatório)
icacls "C:\Users\SEU_USUARIO\Downloads\ssh-key-XXXXX.key" /inheritance:r /grant:r "SEU_USUARIO:(R)"

# 2. Conecta no servidor
ssh -i "C:\Users\SEU_USUARIO\Downloads\ssh-key-XXXXX.key" ubuntu@<IP_DA_VM>
```

Quando aparecer `Are you sure you want to continue connecting?` → digite `yes`

**Resultado esperado:**
```
ubuntu@passeios-mantiqueira:~$
```

---

## ETAPA 2 — Abrir portas no firewall do Ubuntu

Depois de conectar, rode dentro da VM:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo apt install -y iptables-persistent
sudo netfilter-persistent save
```

> Quando perguntar "Save current rules?" → Yes nas duas perguntas

**Obs:** As portas 80 e 443 já foram abertas no painel do Oracle (Security List). Esse passo abre no firewall interno do Ubuntu.

---

## ETAPA 3 — Instalar dependências

Cole esse bloco inteiro no terminal (leva ~3 minutos):

```bash
sudo apt update && sudo apt upgrade -y

# Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# PM2 — mantém o Node.js rodando e reinicia automaticamente
sudo npm install -g pm2

# Nginx — servidor web / proxy
sudo apt install -y nginx

# Certbot — SSL gratuito
sudo apt install -y certbot python3-certbot-nginx

# Git
sudo apt install -y git

# Confirmar
echo "Node: $(node -v) | Nginx: $(nginx -v 2>&1)"
```

**Resultado esperado:**
```
Node: v20.x.x | Nginx: nginx/1.18.x
```

---

## ETAPA 4 — Criar estrutura de pastas

```bash
sudo mkdir -p /data/uploads /data/db
sudo chown -R ubuntu:ubuntu /data
```

- `/data/db` → banco de dados SQLite
- `/data/uploads` → imagens enviadas pelos usuários

---

## ETAPA 5 — Clonar o projeto

```bash
cd /home/ubuntu
git clone https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git app
cd app/backend
npm install --omit=dev
```

### Se o repositório for privado

1. Gere uma chave SSH na VM:
```bash
ssh-keygen -t ed25519 -C "oracle-deploy" -f ~/.ssh/deploy_key -N ""
cat ~/.ssh/deploy_key.pub
```
2. Copie o resultado
3. No GitHub → repositório → Settings → Deploy Keys → Add deploy key → cole a chave

---

## ETAPA 6 — Criar o .env de produção

```bash
nano /home/ubuntu/app/backend/.env
```

Cole e preencha com seus valores:

```env
NODE_ENV=production
PORT=3001
JWT_SECRET=GERE_AQUI_UMA_STRING_LONGA
DATABASE_URL="file:/data/db/passeios.db"
UPLOAD_DIR=/data/uploads
FRONTEND_URL=https://SEU_DOMINIO.COM
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Para gerar o JWT_SECRET:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Salvar: `Ctrl+X` → `Y` → Enter

---

## ETAPA 7 — Rodar o banco de dados

```bash
cd /home/ubuntu/app/backend
npx prisma migrate deploy
npx prisma generate
```

---

## ETAPA 8 — Iniciar a API com PM2

```bash
cd /home/ubuntu/app/backend
pm2 start server.js --name passeios-api
pm2 save

# Configura para reiniciar automaticamente se o servidor reiniciar
pm2 startup
# IMPORTANTE: copia e executa o comando que ele mostrar (começa com "sudo env PATH=...")
```

Verificar:
```bash
pm2 status
# Deve mostrar passeios-api | online
```

Ver logs em tempo real:
```bash
pm2 logs passeios-api
```

---

## ETAPA 9 — Configurar o Nginx

```bash
sudo nano /etc/nginx/sites-available/passeios
```

Cole:

```nginx
server {
    listen 80;
    server_name SEU_DOMINIO.COM www.SEU_DOMINIO.COM;

    # Frontend estático (HTML, CSS, JS)
    root /home/ubuntu/app;
    index index.html;

    location / {
        try_files $uri $uri.html $uri/ =404;
    }

    # API Node.js
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Uploads
    location /uploads/ {
        proxy_pass http://127.0.0.1:3001;
    }

    gzip on;
    gzip_types text/plain text/css application/json application/javascript;
}
```

Salvar: `Ctrl+X` → `Y` → Enter

```bash
sudo ln -s /etc/nginx/sites-available/passeios /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## ETAPA 10 — SSL com Let's Encrypt (requer domínio)

Primeiro aponte seu domínio para o IP da VM (registro tipo A no seu registrador).
Aguarde ~10 minutos e teste: `ping SEU_DOMINIO.COM` deve retornar o IP da VM.

```bash
sudo certbot --nginx -d SEU_DOMINIO.COM -d www.SEU_DOMINIO.COM
```

Responda:
- Email → seu email
- Agree to terms → `A`
- Share email → `N`
- Redirect HTTP to HTTPS → `2`

SSL ativo. Renovação automática já configurada pelo Certbot.

---

## ETAPA 11 — Corrigir URL da API no frontend

O frontend ainda aponta para `localhost:3001`. Precisa trocar para a URL de produção.

Crie o arquivo `assets/js/core/config.js` no projeto:

```js
window.API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:3001'
    : 'https://SEU_DOMINIO.COM';
```

Substitua `http://localhost:3001` nos arquivos JS:
```bash
grep -rl "localhost:3001" /home/ubuntu/app/assets/js/ | xargs sed -i "s|http://localhost:3001|window.API_BASE|g"
```

Adicione em cada HTML (antes do `auth.js`):
```html
<script src="assets/js/core/config.js"></script>
```

---

## ETAPA 12 — CI/CD com GitHub Actions

Assim cada `git push` na branch `main` faz o deploy automaticamente.

### Secrets no GitHub

GitHub → Repositório → Settings → Secrets and variables → Actions:

| Nome | Valor |
|------|-------|
| `ORACLE_HOST` | IP da VM |
| `ORACLE_USER` | `ubuntu` |
| `ORACLE_SSH_KEY` | Conteúdo da private key (.key) |

### Arquivo de workflow

Crie `.github/workflows/deploy.yml` no repositório:

```yaml
name: Deploy Oracle Cloud

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.ORACLE_HOST }}
          username: ${{ secrets.ORACLE_USER }}
          key: ${{ secrets.ORACLE_SSH_KEY }}
          script: |
            cd /home/ubuntu/app
            git pull origin main
            cd backend
            npm install --omit=dev
            npx prisma migrate deploy
            pm2 restart passeios-api
            echo "Deploy OK: $(date)"
```

---

## Comandos do dia a dia

```bash
# Ver status da API
pm2 status

# Ver logs da API
pm2 logs passeios-api

# Reiniciar a API
pm2 restart passeios-api

# Atualizar o projeto manualmente
cd /home/ubuntu/app
git pull origin main
cd backend
npm install --omit=dev
npx prisma migrate deploy
pm2 restart passeios-api

# Testar Nginx
sudo nginx -t
sudo systemctl reload nginx

# Ver logs do Nginx
sudo tail -f /var/log/nginx/error.log
```

---

## Arquitetura final

```
Usuário
  │
  ▼
Nginx (porta 443 — HTTPS)
  ├── /           → /home/ubuntu/app  (HTML/CSS/JS)
  ├── /api/*      → Node.js porta 3001 (via PM2)
  └── /uploads/*  → Node.js porta 3001 (via PM2)
         │
         ▼
    SQLite em /data/db/passeios.db
    Uploads em /data/uploads/
```

---

## Informações da VM (preencha após criar)

```
IP público:     ___________________
Região:         ___________________
Shape:          VM.Standard.E2.1.Micro
Domínio:        ___________________
```
