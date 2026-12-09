# Auditoria técnica da ASSETTO

O [fechamento técnico](FINAL_ACCEPTANCE_MATRIX.md) registra as verificações posteriores e substitui as estimativas desta auditoria sobre grants, credenciais, convites e recuperação.

A revisão começou no commit c88728e713c47967d36519dd641f373dbf33d921, referência de reversão. As verificações de produção foram de leitura. Os testes com gravação usaram dados descartáveis.

| Área | Evidência e resultado |
| --- | --- |
| Autenticação | Testes de papéis e token, convites restritos ao owner, logout no provedor, limpeza do estado local ao detectar sessão inválida e respostas privadas sem cache. Erros de validação de autenticação deixam de refletir os dados enviados. O acesso ainda expira no servidor; o painel solicita novo login. |
| CMS, mídia e SEO | Cobertura automatizada de revisões, restauração, uploads, URLs, imagens privadas e HTML inicial. A retirada de artigos passou a exigir a revisão vigente e registrar a operação sem apagar o rascunho. |
| Preview | A prévia usa iframe sem allow-same-origin, canal dedicado, dados explicitamente permitidos e CSP sem conexão direta ou envio de formulários. Os testes anteriores do editor e a checagem pública do iframe complementam a revisão de código. |
| PostgreSQL | PostgreSQL 18.7 em binários oficiais EDB, ligado apenas a 127.0.0.1, fora de produção. Alembic até 0003. Duas gravações simultâneas com a mesma revisão resultaram em 200 e 409. Publicação, restauração e bloqueio de exclusão de mídia histórica passaram. |
| RLS e grants | Nove tabelas com RLS ativa e zero políticas. O fechamento confirmou sete grants diretos em cada uma de managed_pages, media_images e site_content para cada papel da API. RLS restringe acesso às linhas, enquanto TRUNCATE e REFERENCES escapam da RLS. Consulte a matriz para os papéis e scripts exatos. |
| Dependências e CI | A auditoria encontrou avisos em Starlette e python-dotenv. Atualizados apenas o framework dependente e os pacotes afetados. pip-audit sem avisos no conjunto resolvido. CI ampliada para mypy ., JavaScript e PostgreSQL descartável. |
| Responsividade | Homepage, catálogo, Sites e entrada do painel foram medidos em 1440, 1280, 1024, 768, 390 e 360 px, sem rolagem horizontal no documento. O teste de edição autenticada com conta real continua no checklist. |
| Acessibilidade | axe-core nas mesmas quatro rotas, sem violações automatizadas detectadas no conjunto executado. Contraste sobre fundos e gradientes pede inspeção manual. Leitor de tela e todos os estados do painel autenticado exigem validação adicional. |
| Desempenho | Medição laboratorial em Chrome: LCP entre 164 e 2136 ms nas quatro amostras iniciais. CLS inicial de Sites em 0,429, atribuído majoritariamente ao rodapé exibido antes da montagem. A correção mantém o rodapé visualmente oculto enquanto o módulo é carregado. Sem dados de campo ou INP verificado. |

## Configuração e limitações para operação

- **Impeditiva para uso comercial no plano Hobby.** A Vercel restringe Hobby a uso pessoal não comercial. A equipe deve confirmar um plano ou hospedagem compatível antes da operação comercial. Nenhum plano foi alterado. [Diretrizes Vercel](https://vercel.com/docs/limits/fair-use-guidelines)
- **Impeditiva para verificar e-mail e convites.** Confirme a existência de SUPABASE_SECRET_KEY no ambiente Production da Vercel, sem copiar o valor para a documentação. No Supabase, autorize o retorno https://assetto-three.vercel.app/admin em Auth → URL Configuration. Em Auth → SMTP, configure remetente verificado, host, porta e credenciais de um provedor autorizado. Após o deploy, um owner deve testar convite e recuperação com uma caixa interna autorizada. A configuração efetiva da credencial e a entrega de SMTP não foram confirmadas por leitura. [SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
- **Importante.** Notificações do aplicativo são independentes do SMTP de Auth. Confira EMAIL_PROVIDER=resend, RESEND_API_KEY, remetente verificado e destinatário. Um registro salvo confirma a solicitação. O aceite pelo provedor e a entrega na caixa exigem evidências separadas.
- **Importante.** Autorizar revisão e eventual revogação dos grants excedentes no Supabase. Preservar o acesso da aplicação e validar o caminho de reversão antes de qualquer mudança remota.
- **Importante.** Confirmar o domínio canônico comercial antes de qualquer mudança em PUBLIC_SITE_URL, DNS ou redirecionamentos. A validação técnica usou o domínio oficial atualmente configurado.
- **Melhoria futura.** Monitorar tamanho do banco, egress, pausas do plano gratuito e latência das imagens. O limite atual por arquivo é 2 MiB e a biblioteca é limitada a 100 MiB. Considerar Storage privado se uso da biblioteca se aproximar desse limite ou se a leitura de binários afetar latência e backups. O plano gratuito do Supabase inclui 500 MB de banco e 1 GB de Storage. [Limites Supabase](https://supabase.com/pricing)
- **Pendência de aceitação.** Login real, entrega de e-mail, leitor de tela, contraste manual e aplicação dos arquivos oficiais de marca devem ser conferidos com a equipe. Nenhum arquivo provisório foi publicado.
