# Modelos de comunicação profissional

O menu **Comunicação profissional** abre os modelos de SMS, e-mail e e-mail de aniversário no motor versionado de registros Orbit. A equipe pode criar e revisar rascunhos no workspace. As ações usam a permissão `plugin.gastro-clinic.write`, o escopo de recurso e a auditoria já fornecidos pelo Orbit.

O formulário guarda nome, tipo, assunto opcional e conteúdo. O assunto é obrigatório para e-mail de aniversário. Os marcadores aceitos na prévia local são `#nome_paciente#`, `#pronome_tratamento#`, `#nome_profissional#`, `#data#` e `#horario#`; qualquer outro marcador é rejeitado. Nome, assunto e corpo usam proteção de campo do Orbit. O título SQL permanece fixo como “Modelo de comunicação”.

As três telas observadas de configuração profissional também estão representadas em **Configurações de comunicação · rascunhos**. Os campos persistidos registram preferências de SMS/e-mail, rótulo livre do horário e conteúdo; não são configurações ativas. As opções exatas do seletor de horário e as associações com profissional não foram confirmadas, portanto não há enum inventado nem vínculo presumido. Conteúdo textual é protegido pelo Orbit; a gravação depende de `ORBIT_DATA_ENCRYPTION_KEY` configurada no runtime. Essa configuração operacional não foi verificada nesta etapa.

A prévia local está disponível tanto para modelos quanto para os campos textuais dos rascunhos de configuração (`custom_msg`, `custom_email`, `subject`, `content`). Substitui os marcadores conhecidos com valores fictícios e apresenta o resultado como texto, sem interpretar HTML; marcadores desconhecidos são recusados no salvamento. Ela não envia SMS/e-mail, não consulta cadastros de pacientes e não contata destinatários. A configuração de provedor, ativação de entrega, consentimento, agendamento e estados de entrega não são oferecidos: as referências observam telas de configuração, mas não comprovam persistência, envio nem integração. Os campos e limites locais são escolhas conservadoras para administração de rascunhos.

Rascunhos de configuração também não ativam envio, agendamento, campanha de aniversários ou integração. A tela original não comprovou essas operações; o estado `is_active` é apenas dado do rascunho e não altera o comportamento do sistema.

## Validação

- As oito suítes recomendadas pelo `impact` passaram 39/39, incluindo os contratos de comunicação (20/20 na suíte Gastro clinic), autorização/cifra genérica e testes PostgreSQL descartáveis de Gastro, financeiro, estoque e relatórios. Nenhum banco de produto foi usado.
- TypeScript das APIs e ESLint dos contratos comuns passaram nos seis runtimes; TypeScript/ESLint do editor compartilhado passou nos seis.
- Builds completos da API e Web Gastro passaram nesta etapa; o build Web executou ESLint e Next.js produção. Catálogo e compatibilidade dos plugins passaram nos seis ambientes. Nenhuma migration, banco operacional ou serviço externo foi usado.
