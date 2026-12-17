# Importação do FrotaCadastro para o Lovable

## Objetivo

Trazer o aplicativo do ZIP para este projeto, preservando suas funções e identidade visual, com dados e contas no Lovable Cloud. Adaptar o acesso: o administrador gerencia todos os motoristas; cada usuário comum é um motorista e consulta e altera somente a própria ficha, além de seu perfil.

## O que foi confirmado no arquivo

- Aplicativo web em React, TypeScript e TanStack Start.
- Telas de entrada, lista de motoristas, novo cadastro e detalhes com edição e exclusão.
- Estrutura `drivers` com dados pessoais, endereço, CPF, CNH, contatos, classificação e referência à foto.
- Código para busca por nome ou CPF, alertas de vencimento de CNH, preenchimento por CEP, contato pelo WhatsApp e upload de foto.
- O arquivo de migração permite operações para qualquer usuário autenticado. Essas regras serão substituídas pelo acesso definido por você; isso não confirma as permissões de nenhum serviço antigo em funcionamento.
- O ZIP não inclui exportação dos cadastros, usuários nem fotos armazenadas. Inclui um arquivo de ambiente, que será excluído da importação.
- Há testes de CPF, vencimento de CNH e reconhecimento da página inicial.

## 1. Preparar a importação

- Criar o aplicativo web usando a estrutura suportada pelo Lovable.
- Importar apenas os arquivos necessários, sem credenciais, configurações de conexão antigas, metadados de repositório ou arquivos gerados incompatíveis.
- Preservar o nome FrotaCadastro, textos em português e visual existente, sem redesenhar o aplicativo.
- Registrar o andamento separado de código, estrutura de dados, registros antigos, usuários, fotos e verificações. Pendências de dados antigos não impedirão preparar a prévia.

## 2. Criar os dados e perfis no Lovable Cloud

- Habilitar Lovable Cloud durante a execução do plano.
- Recriar os campos necessários dos motoristas e a unicidade do CPF.
- Criar perfis individuais com nome de exibição e foto opcional. Cada usuário poderá consultar e editar somente seu perfil.
- Manter as permissões administrativas separadas do perfil, sem permitir que alguém se promova a administrador.
- Associar cada conta de motorista a uma única ficha por vínculo controlado pelo administrador. Não confundir o criador do cadastro com o motorista titular.
- Não vincular fichas automaticamente por CPF ou por informações informadas pelo próprio usuário.

## 3. Configurar entrada e autorização

- Preservar os métodos de entrada previstos no aplicativo: e-mail e senha, Google e Lovable, conforme disponibilidade e configuração dos provedores.
- Habilitar explicitamente a entrada por e-mail e manter confirmação de e-mail.
- Incluir recuperação de senha com tela para definir uma nova senha.
- Novas contas terão perfil, mas ficarão aguardando autorização, sem acesso a cadastros de motoristas.
- Preparar um meio seguro de designar o primeiro administrador a partir de uma conta e e-mail verificados indicados pelo proprietário. Nunca promover automaticamente a primeira pessoa que se cadastrar.
- O administrador poderá autorizar contas de motoristas e associá-las às respectivas fichas. O e-mail da conta administrativa será solicitado na execução, quando necessário.

## 4. Adaptar as telas ao tipo de usuário

| Ação | Administrador | Motorista autorizado |
| --- | --- | --- |
| Consultar lista e totais gerais | Sim | Não |
| Criar e excluir cadastros de motoristas | Sim | Não |
| Consultar e editar ficha | Todas | Somente a própria |
| Consultar e editar perfil pessoal | Próprio perfil | Próprio perfil |
| Autorizar usuários e vincular fichas | Sim | Não |

- Manter lista, busca, indicadores de CNH, criação, edição e exclusão para o administrador.
- Direcionar o motorista para sua própria ficha e disponibilizar o perfil pessoal para ambos os tipos de usuário.
- Manter validação de CPF, campos de contato e endereço, consulta de CEP, foto, classificação e indicação de vencimento na ficha, respeitando os limites de acesso.
- Impedir que edição de ficha altere o vínculo da conta, as permissões ou campos de controle do sistema.
- Aplicar essas regras também nas operações de dados e arquivos, não apenas escondendo botões.

## 5. Fotos e dados existentes

- Criar armazenamento privado para fotos no Lovable Cloud. O administrador acessa todas as fotos de motoristas; cada motorista acessa somente a sua.
- Preservar envio de arquivo e captura de foto quando o navegador e dispositivo permitirem.
- Após disponibilizar a prévia, solicitar exportações CSV ou JSON dos motoristas e usuários, com identificadores originais e e-mails, além dos arquivos das fotos e suas referências, caso existam dados antigos a importar.
- Filtrar dados de credenciais antes de importar registros. Preservar identificadores, relações e dados pessoais compatíveis, sem copiar senhas ou sessões.
- Usuários existentes manterão os dados e vínculos importados. No primeiro acesso, confirmarão o e-mail e definirão uma nova senha; senhas e sessões antigas não serão transferidas.
- Quando faltarem exportações ou houver vínculos ambíguos, manter a importação correspondente pendente, sem conceder acesso por aproximação.

## 6. Verificar antes de concluir

- Conferir compilação e executar os testes existentes, adaptando-os ao projeto importado.
- Adicionar testes para as regras de administrador, motorista vinculado e conta ainda não autorizada.
- Testar criação, consulta, edição e exclusão com administrador; verificar persistência dos dados e fotos.
- Testar acesso e edição da própria ficha com motorista e negar acesso à ficha e foto de outro motorista, inclusive por endereço direto e operações de dados.
- Verificar edição isolada dos perfis, bloqueio de alteração de permissões e comportamento após sair da conta.
- Conferir entrada, recuperação de senha, busca, CPF duplicado, limites dos alertas de CNH, consulta de CEP, WhatsApp e envio de foto.
- Conferir as telas em computador e celular. A captura por câmera real e as etapas que exigirem interação com e-mail serão identificadas se não puderem ser verificadas aqui.
- Se houver importação de dados antigos, comparar contagens, vínculos e fotos, e testar o primeiro acesso de um usuário importado.

## Detalhes técnicos

- Usar TanStack Start com as versões suportadas pela estrutura criada no Lovable; não sobrescrever as versões centrais com as do ZIP.
- Manter `drivers` como cadastro de motoristas e adicionar vínculo de titularidade único e protegido, independente de `created_by`.
- Criar `profiles` vinculado às contas, com criação automática e políticas de acesso individual. Armazenar papéis em `user_roles`, nunca em campos editáveis do perfil.
- Usar políticas de acesso a linhas para negar acesso anônimo, limitar motoristas ao vínculo autorizado e permitir operações administrativas somente com papel validado no servidor.
- Proteger também o armazenamento privado e renovar links temporários de fotos quando necessário.
- Validar entradas na interface e no servidor ou nas restrições da estrutura de dados, incluindo campos que o usuário não pode modificar.
- Não tratar arquivos auxiliares de cron como prova de tarefas agendadas; preservar qualquer integração adicional somente se seu uso real for confirmado durante a importação.

## Critério de entrega

A prévia deverá permitir o uso do aplicativo com novas contas autorizadas, administrador e motorista com acessos separados. A migração completa dos dados antigos dependerá das exportações e fotos, se existirem, e da verificação dos acessos importados. A conta do primeiro administrador dependerá da identificação segura fornecida pelo proprietário.