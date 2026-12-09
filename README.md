# Site Igreja de Nova Vida Botafogo

Site da Igreja Nova Vida de Botafogo em **React + Vite + TypeScript**.

[Acesse o site](https://invbotafogo.com.br)

---

## Como rodar localmente

Precisa do [Node.js](https://nodejs.org) 20 ou superior.

```bash
npm install     # instala as dependências
npm run dev     # sobe em http://localhost:8080
```

Outros comandos:

```bash
npm run build     # gera o site em dist/
npm run preview   # serve o dist/ para conferir o build de produção
npm run deploy    # build + publica na branch gh-pages com o CNAME invbotafogo.com.br
```

> O deploy em produção acontece sozinho: o workflow `.github/workflows/deploy.yml`
> roda `npm run build` a cada push na `main` e publica o `dist/`. O `npm run deploy`
> é só para publicação manual.

---

## Estrutura

```
index.html                 entrada do Vite
vite.config.ts             build, base e cópia do 404.html
vercel.json                rewrite de SPA para o ambiente de teste na Vercel
src/
  main.tsx                 monta o React e o BrowserRouter
  App.tsx                  rotas e redirecionamentos das URLs antigas
  components/
    layout/                Header, Footer, Layout, WhatsAppFab
    ui/                    Tabs (abas reutilizáveis)
    home/                  HeroHome, EdCalendar, EdLocation, EdHistory,
                           CountUp, icons
    cultos/                NextService, VideoList, VideoCard
    doacao/                BankDetails, PixButton
    estudos/               StudyIndex, StudyPanel, ClassCard
    ministerios/           MinistryCard, MinistryDetail, MinistryDetailSolo
    contato/               ContactForm
  pages/                   Home, Cultos, Doacao, Contato, Estudos, Ministerios
  hooks/                   useLatestVideos, useNextService, useProgramacaoMensal,
                           useMobileMenu, useScrollFade, useScrollProgress,
                           useReveal, useRodapeAVista, useDocumentTitle
  lib/                     constants, cultos, estudos, ministerios,
                           programacao, youtube
  styles/                  um .css por componente + global.css
  assets/                  imagens e PDFs das aulas
```

### Estilos

O `styles.css` antigo foi dividido por componente, **mantendo os nomes de classe
originais**. Cada componente importa o seu próprio `.css`; o `global.css` tem só
o que é realmente global (variáveis, reset, `body`, fundo, sticky footer).

### Rotas

| Rota | Página |
|---|---|
| `/` | Home |
| `/cultos` | Cultos |
| `/doacao` | Doação |
| `/contato` | Contato |
| `/estudos` | Estudos — abas EBD e Capacitação (`?aba=capacitacao`) |
| `/ministerios` | Ministérios (`?ministerio=louvor` abre o painel direto) |

As URLs antigas (`/doe.html`, `/estudo.html`, `/capacitacao.html`,
`/ministries.html`…) redirecionam para as novas, então links já indexados
continuam funcionando.

---

## Dados que vêm de fora do build

**Vídeos dos cultos.** O workflow `.github/workflows/update-videos.yml` roda o
script Python `scripts/save_last_three_youtube_videos.py` a cada 4 horas (6× por
dia) e
grava o `videos.json` na branch `data`. O hook `useLatestVideos()` consome esse
arquivo direto do GitHub. Nem o script nem o workflow foram alterados na migração.

**Agenda do mês (Agenda INVB).** Os eventos extras do mês vêm do banco da
[Agenda INVB](https://agenda.invbotafogo.com.br), não do código. O hook
`useProgramacaoMensal()` lê na hora as programações marcadas com a caixinha
"Site" no admin da agenda. Veja a seção "Agenda do mês" abaixo.

**PDFs e imagens das aulas.** São servidos direto do repositório via
`raw.githubusercontent.com/.../main/src/assets/...` (constante `ASSETS_RAW_BASE`
em `src/lib/constants.ts`).

> ⚠️ **Não mova a pasta `src/assets/`.** Esses links dependem do caminho exato do
> arquivo dentro do repositório. Mover a pasta quebra os PDFs e as imagens de
> todas as aulas de uma vez.

---

## Agenda do mês (Agenda INVB)

O calendário da home tem duas partes:

| Parte | De onde vem | Como mudar |
| --- | --- | --- |
| Programação **semanal** (EBD, cultos de domingo, quarta e quinta) | Fixa no código | `PROGRAMACAO_SEMANAL` em `src/lib/programacao.ts` |
| Eventos **extras do mês** | Banco da Agenda INVB (Supabase) | Marcar a caixinha **Site** no admin de agenda.invbotafogo.com.br |

`fetchProgramacaoMensal()` (em `src/lib/programacao.ts`) lê da tabela
`agenda_eventos` só as linhas do mês corrente (fuso de Brasília) com
`site_oficial = true`, e `montarProgramacaoMensal()` monta as semanas de
domingo a sábado. Marcou ou desmarcou no admin, o site muda na próxima visita.

Como cada campo vira o card:

| No admin da agenda | No site |
| --- | --- |
| Programação | título (CAIXA ALTA vira texto normal) |
| Horário | horário |
| Rótulo e explicação | texto dourado abaixo do título (`Rótulo — explicação`) |
| Dia só com rótulo (feriado) | o rótulo vira o título |

A leitura é pública e usa a chave **publicável** do Supabase, feita para ficar
no navegador; quem protege os dados é o banco (RLS: todo mundo lê, só admin
grava). Se o banco não responder, o calendário mostra o aviso de agenda
indisponível em vez de um mês vazio.

---

## Formulário de contato (EmailJS)

O formulário usa o [EmailJS](https://www.emailjs.com). Crie um `.env` na raiz a
partir do `.env.example`:

```
VITE_EMAILJS_SERVICE_ID=service_xxx
VITE_EMAILJS_TEMPLATE_ID=template_xxx
VITE_EMAILJS_PUBLIC_KEY=xxxxxxxx
```

O template do EmailJS precisa esperar exatamente estes três campos. Eles são os
atributos `name` dos inputs em `src/components/contato/ContactForm.tsx` — é esse
arquivo que manda, não este README:

| Campo | Conteúdo | No template do EmailJS |
| --- | --- | --- |
| `from_name` | nome de quem escreveu | `{{from_name}}` |
| `reply_to` | e-mail de quem escreveu | `{{reply_to}}` |
| `message` | a mensagem | `{{message}}` |

O envio usa `emailjs.sendForm()`, que leva os campos do formulário pelo atributo
`name`. **Se um nome não bater com a variável do template, o e-mail chega com
aquele trecho em branco — e o site não acusa erro nenhum**, porque o envio foi
aceito. Ao renomear um input, renomeie a variável no template junto.

Vale também apontar o campo *Reply To* do template para `{{reply_to}}`: assim,
responder o e-mail vai direto para quem escreveu, em vez da conta da igreja.

Como o Vite injeta essas variáveis no build, elas também precisam existir no
ambiente que gera o build de produção (GitHub Actions) e no projeto da Vercel.
Sem elas o formulário mostra uma mensagem de erro em vez de enviar.
