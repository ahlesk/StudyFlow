# StudyFlow

Cronômetro de estudos para desktop Linux. A ideia é simples: o tempo que você
estuda vira **saldo**, e você troca esse saldo por tempo de lazer em
atividades que você mesmo cadastra (jogos, séries, redes sociais, etc.).

> Estudei 2 horas → tenho 2 horas para distribuir entre minhas atividades de lazer.

## Funcionalidades

**Timer**
- Contagem progressiva (cronômetro, não regressivo) com anel animado em SVG
  que usa 25 minutos como referência visual de um ciclo.
- Estados: `Iniciar` → `Pausar`/`Continuar` → `Salvar` ou `Resetar`.
- Campo de texto editável para nomear cada sessão antes de salvar.
- Indicadores no topo: tempo estudado **hoje**, **saldo** de estudo ainda não
  distribuído, e número de **sessões** do dia.

**Atividades**
- 3 atividades padrão: Jogos 🎮, Séries/Filmes 🎬, Redes Sociais 📱.
- Criação de novas atividades com nome + emoji (picker com 18 opções ou
  emoji digitado à mão).
- **+ Ganhar tempo** — distribui minutos do saldo de estudo para uma atividade.
- **Usar tempo** — desconta minutos do saldo daquela atividade quando você
  efetivamente usa o lazer.
- Barra de progresso por atividade (quanto do tempo ganho já foi consumido).
- **Saldo total** no rodapé da barra lateral, somando o saldo de todas as
  atividades.
- Remoção de atividades (com confirmação).

**Histórico**
- Aba separada com todas as sessões salvas, nome, data/hora e duração.
- Soma total do tempo estudado.

Todos os dados (sessões e atividades) são salvos localmente via
`localStorage` do WebKit, em `~/.local/share/studyflow/webkit-data`, e
persistem entre reinicializações do app.

## Como funciona o modelo de saldo

- Cada sessão salva soma ao **total estudado**.
- `SALDO` (topo) = total estudado − total já distribuído para atividades
  (via "Ganhar tempo"). É o saldo ainda "livre" para alocar.
- Cada atividade guarda `earned` (quanto já recebeu) e `used` (quanto já foi
  gasto); o saldo dela é `earned − used`.
- `SALDO TOTAL` (rodapé) = soma do saldo de todas as atividades — ou seja,
  quanto tempo de lazer você ainda tem disponível no total.

## Stack técnica

O app é um **app nativo GTK**, não Electron: a UI (`app/index.html`,
`style.css`, `app.js` — HTML/CSS/JS puro, sem build step, sem dependências
externas) roda dentro de uma `WebKit2.WebView` embutida numa janela GTK3,
via PyGObject (`packaging/studyflow.py`). Essa escolha foi feita porque
GTK3 + WebKitGTK já vêm instalados no Ubuntu, permitindo construir e rodar o
app inteiramente offline, sem precisar baixar o runtime do Electron.

Visual: estética Swiss/dark, acento verde-lima `#b8f566`, fonte
`JetBrains Mono` para os contadores e `Outfit` para o corpo — com fallback
automático para `Ubuntu Mono` / `Ubuntu` caso essas fontes não estejam
instaladas no sistema (veja [Fontes](#fontes) abaixo).

## Estrutura do projeto

```
StudyFlow/
├── app/                      # UI (carregada dentro da WebView)
│   ├── index.html
│   ├── style.css
│   └── app.js                # estado, timer, persistência, render
├── packaging/
│   ├── studyflow.py          # janela GTK3 + WebKit2 (launcher)
│   ├── studyflow.desktop     # entrada de menu (.desktop)
│   ├── gen_icon.py           # gera os ícones (PIL, offline)
│   ├── icons/                # ícones gerados (16..512px + .ico)
│   └── build-deb.sh          # monta e empacota o .deb
└── dist/                     # saída do build (.deb + staging dir)
```

## Rodando em modo desenvolvimento

Requer `python3-gi`, `gir1.2-gtk-3.0` e `gir1.2-webkit2-4.1` (padrão em
instalações desktop do Ubuntu).

```bash
cd packaging
python3 studyflow.py
```

O script detecta automaticamente que está rodando a partir do código-fonte
(usa `../app/index.html`) em vez do caminho instalado
(`/usr/share/studyflow/app/index.html`).

## Gerando o instalador .deb

```bash
cd packaging
./build-deb.sh
```

Gera `dist/studyflow_1.0.0_all.deb`. O script não depende de rede — usa
apenas `dpkg-deb` e `fakeroot`.

### Instalar

```bash
sudo dpkg -i dist/studyflow_1.0.0_all.deb
sudo apt-get install -f   # resolve dependências, se faltar alguma
```

Depois disso o StudyFlow aparece no menu de aplicativos, ou pode ser aberto
via terminal com `studyflow`.

### Desinstalar

```bash
sudo apt-get remove studyflow
```

## Fontes

O sistema usado para gerar este projeto não tinha acesso à internet nem as
fontes `JetBrains Mono`/`Outfit` instaladas. O CSS já declara essas fontes
como preferência; se você instalar os pacotes correspondentes (ex.:
`sudo apt install fonts-jetbrains-mono` e a fonte Outfit manualmente), o
app passa a usá-las automaticamente — nenhuma alteração de código é
necessária.

## Licença

MIT.
