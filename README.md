# Lojume — Clickable Prototype · Versão Estendida

Responsive, self-contained web prototype of **Lojume**, a mobile-first point-of-sale and remote management app for small clothing stores in Brazil.

Built with plain HTML, CSS, and vanilla JavaScript (classic `<script>` tags, no build step, no external dependencies, zero network requests).

## How to Open

1. **Directly from disk (`file://`)**: Double-click `index.html` or open `file:///.../Prototipo_Beta/index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
2. **Static host / local server**: Serve the repository root with any static server (e.g. GitHub Pages or `python -m http.server 8000`) and open `http://localhost:8000/`.

State is held in memory and mirrored to `localStorage` (wrapped in `try/catch`). Use **"Resetar dados"** in the Demo panel at any time to restore the initial UX Kit §15 dataset.

## Demo Panel Usage

Open the **Painel de demonstração** in any of three ways:

- **Desktop / Tablet (`>= 768px`)**: Click the floating **Demo** button at the bottom-left corner.
- **Mobile (`< 768px`)**: Open the **Mais** tab (`#/mais`) and tap **Abrir painel Demo**.
- **Anywhere**: **Triple-tap** (3 clicks/taps within ~750ms) on the **Lojume** logo in the top bar, sidebar, or profile picker.

Controls inside the Demo panel:

- **Perfil ativo**: Switch live between **Jéssica — Funcionária** (cost and margin hidden; discounts `> 10%` require owner approval) and **Débora — Dona** (sees **Hoje** live dashboard, notifications bell, average cost, gross margin, and stock cost value).
- **Conexão com a internet**: Toggle **Online** / **Offline (sem internet)**.
  - While offline, a discreet banner appears and completed sales receive provisional numbers (`P-0001`, `P-0002`, …) with status **Pendente de envio**.
  - When toggled back online, the banner displays **"Enviando 1 venda…"** (or **"Enviando N vendas…"**) and assigns sequential definitive numbers (`#0138`, `#0139`, …).
- **Estado do caixa**: Toggle the simulated cash drawer between **Caixa aberto** and **Caixa fechado**.
- **Disparar notificação**: Triggers a simulated top push notification banner and adds an unread entry to **Notificações** (`#/notificacoes`).
- **Resetar dados**: Clears persisted changes and restores the seeded 13 sales (`#0125`–`#0137`, totaling `R$ 2.170,20`, ready for `#0138` to reach 14 sales / `R$ 2.380,00`), stock counts, customers, and notifications.

## Desktop Keyboard Shortcuts (`#/vender`)

- `F2`: Focus the POS search / USB barcode input.
- `Enter` (inside search): Immediately adds the matching variant barcode to the cart (simulating a USB barcode scanner).
- `F8`: Open Payment (`#/vender/pagamento`, rendered as a right side panel at `>= 1280px`).
- `Esc`: Close the active modal / bottom sheet / side panel, or navigate back from a sub-screen.

## Route List

### Built in Task A

| Hash Route | UX Kit ID | Description |
|---|---|---|
| `#/` | S-02 | Profile picker (**Jéssica — Funcionária** / **Débora — Dona**) |
| `#/inicio` | S-03 | Employee home (greeting, **Vender agora** CTA, cash status, shortcuts) |
| `#/hoje` | S-04 | Owner live dashboard (**Hoje**: KPIs, payment bars, cash status, alerts, live sales feed) |
| `#/notificacoes` | S-05 | Owner notifications center with unread indicator |
| `#/vender` | S-10 / S-18 | Responsive POS: mobile single-column (`< 1280px`) and desktop two-column (`>= 1280px`), with S-11 Grid picker, S-13 Inline customer, and S-14 Discount |
| `#/vender/escanear` | S-12 | Simulated camera barcode scanner (**Simular leitura** adds `Vestido Midi · Azul · M`) |
| `#/vender/pagamento` | S-15 | Split payment, numeric keypad, quick cash buttons (`R$ 50` / `R$ 100` / `R$ 200`), change calculation (full screen `< 1280px`, right side panel `>= 1280px`) |
| `#/venda-concluida/:id` | S-16 | Sale confirmation (`Venda #0138 registrada` or `P-0001`), change highlight, print/WhatsApp/new sale actions |
| `#/recibo/:id` | S-17 | Thermal receipt preview (`58 mm` / `80 mm` toggle, non-fiscal notice, simulated print & WhatsApp PDF share; `?via=2` renders `*** 2ª VIA ***`) |
| `#/vendas` | S-20 | Today's sales list with search and channel/status filters |
| `#/vendas/:id` | S-21 | Sale detail with **Reimprimir (2ª via)** and Task B stubs for **Troca** / **Cancelar venda** |
| `#/estoque` | S-30 | Stock list with search and **Todos** / **Estoque baixo** / **Sem estoque** filters |
| `#/estoque/:slug` | S-31 | Product `color × size` stock matrix (e.g. `#/estoque/vestido-linho`), owner cost/margin card, and **Vender esta peça** |
| `#/mais` | — | Mobile **Mais** navigation hub and Demo panel trigger |

### Placeholders Reserved for Task B ("Em breve neste protótipo")

- `#/caixa` (S-40–S-44 Cash register)
- `#/compras` (S-34 Wholesale trip purchase)
- `#/estoque/novo` (S-33 New product with grid)
- `#/reposicao` (S-35 Restock list — Owner)
- `#/clientes` (S-50–S-51 Customers)
- `#/etiquetas` (S-60–S-61 Barcode labels)
- `#/impressora` (S-70 Bluetooth printer pairing)
- `#/equipe` (S-80 Team & permissions — Owner)
- `#/configuracoes` (S-81 Store & receipt settings — Owner)

## Test Barcodes & Customer Numbers

Type any code below into the POS search input (`#/vender`) and press `Enter`:

| Code | Product · Color · Size | Unit Price | Initial Stock | Notes |
|---|---|---|---|---|
| `VM-AZ-M` | Vestido Midi · Azul · M | `R$ 129,90` | `3` | Primary FL-01 & camera scan item |
| `BT-OW-P` | Blusa Tricô · Off-white · P | `R$ 89,90` | `4` | Second FL-01 item |
| `BT-OW-M` | Blusa Tricô · Off-white · M | `R$ 89,90` | `0` | Triggers zero-stock confirmation dialog |
| `VL-VD-M` | Vestido Linho · Verde · M | `R$ 159,90` | `4` | FL-03 stock lookup item |
| `VL-BG-M` | Vestido Linho · Bege · M | `R$ 159,90` | `1` | Low-stock variant (`baixo`) |
| `VL-BG-G` | Vestido Linho · Bege · G | `R$ 159,90` | `0` | Out-of-stock variant (`esgotado`) |
| `CB-PR-M` | Camiseta Básica · Preto · M | `R$ 49,90` | `8` | Top seller |
| `CJ-AC-40` | Calça Jeans Cintura Alta · Azul claro · 40 | `R$ 159,90` | `1` | Numeric size grid (`36–46`) |
| `CM-CZ-G1` | Conjunto Moletom · Cinza · G1 | `R$ 189,90` | `1` | Extended size grid (`P–GG + G1–G2`) |
| `BC-PR-UN` | Body Canelado · Preto · Único | `R$ 69,90` | `7` | Single-size (`Único`) |

Barcode pattern for all variants: `<PREFIX>-<COLOR>-<SIZE>` (`VM`, `VL`, `BT`, `CJ`, `CB`, `SP`, `CM`, `BC`).

### Test Customers (UX Kit §15)

- Existing customers: `(11) 95555-0101` (Ana Souza), `(11) 95555-0102` (Carla Mendes), `(11) 95555-0103` (Paula Ribeiro), `(21) 95555-0104` (Renata Lima).
- New customer inline flow: enter any other 10–11 digit number such as `(11) 95555-0105` or `(11) 95555-0199` and type only the customer's name.
