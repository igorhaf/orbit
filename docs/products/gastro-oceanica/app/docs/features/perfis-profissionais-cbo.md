# Perfis profissionais demonstrativos por CBO

Fonte: /home/meada/projetos/iclinic/mapeamento_iclinic/94_MATRIZES_VARIANTES/{especialidades_clinicas.md,plano_perfis_reautenticados.json,comparacao_perfis_reautenticados.json}. O catálogo tem 132 opções CBO e combinações explícitas com 15 valores de Profissão. Os seletores são independentes; Outra representa apenas a combinação de teste quando não houve correspondência inequívoca. Nenhum valor afirma licença ou formação.

## Regras documentadas e limites

- A comparação histórica após sair/entrar confirmou 122 combinações; 10 seguem pendentes. Foram comparadas agenda profissional, seções do prontuário, exames/procedimentos e documentos/atestados; não houve diferenças nas páginas/configurações comparadas.
- Portanto, a fonte não sustenta regras, formulários ou permissões diferentes por CBO. As contas distinguem CBO/Profissão e estado da evidência, mas compartilham um papel demonstrativo de somente leitura.
- O resultado é histórico da identidade de teste e não valida permissões de outros usuários. Modelos do cadastro inicial, conteúdo individual e comportamento durante atendimento não foram comparados. Dez perfis seguem pendentes.
- O cadastro profissional associa a conta demonstrativa pelo mesmo e-mail no campo profissional. RBAC permanece separado de Profissão/CBO.
- E-mails usam demo.profissional.cbo-{optionId}@gastro.local. A senha demo local é compartilhada entre as contas e não deve ser usada em produção.

## Dados demonstrativos criados

- Foram criadas 132 contas locais não-ROOT e 132 registros profissionais versionados no workspace Unidade Gastro Oceânica · Demonstração. O e-mail da conta coincide com o e-mail do registro profissional para permitir identificação administrativa.
- Todas as contas usam o perfil RBAC gastro_professional_demo_reader, com somente plugin.gastro-clinic.read. Nenhuma recebeu escrita clínica, edição de antecedentes, prescrição ou poderes de ROOT.
- Cada registro guarda Profissão e CBO conforme a combinação de teste do plano. As 132 fichas foram versionadas após a inclusão do campo Profissão; o CBO foi preservado. Isso não transforma os pares em regra oficial de habilitação.
- O perfil permanece distinto das permissões de acesso. A documentação iClinic não demonstra permissões diferentes por CBO; 10 opções também continuam pendentes de verificação de configuração.

## Cobertura dos 132 perfis

| ID da opção | Profissão testada | CBO | Evidência | Login |
|---:|---|---|---|---|
| 122 | Outra | Acupunturista | confirmado | demo.profissional.cbo-122@gastro.local |
| 099 | Assistente social | Assistente social | confirmado | demo.profissional.cbo-099@gastro.local |
| 103 | Outra | Auxiliar de enfermagem | confirmado | demo.profissional.cbo-103@gastro.local |
| 004 | Biólogo | Biólogo | confirmado | demo.profissional.cbo-004@gastro.local |
| 106 | Outra | Biomédico | confirmado | demo.profissional.cbo-106@gastro.local |
| 105 | Outra | CBO desconhecido ou não informado pelo solicitante | confirmado | demo.profissional.cbo-105@gastro.local |
| 005 | Dentista | Cirurgião dentista - auditor | confirmado | demo.profissional.cbo-005@gastro.local |
| 006 | Dentista | Cirurgião dentista - clínico geral | confirmado | demo.profissional.cbo-006@gastro.local |
| 024 | Dentista | Cirurgião dentista - dentística | confirmado | demo.profissional.cbo-024@gastro.local |
| 025 | Dentista | Cirurgião dentista - disfunção temporomandibular e dor orofacial | confirmado | demo.profissional.cbo-025@gastro.local |
| 007 | Dentista | Cirurgião dentista - endodontista | confirmado | demo.profissional.cbo-007@gastro.local |
| 008 | Dentista | Cirurgião dentista - epidemiologista | confirmado | demo.profissional.cbo-008@gastro.local |
| 009 | Dentista | Cirurgião dentista - estomatologista | confirmado | demo.profissional.cbo-009@gastro.local |
| 010 | Dentista | Cirurgião dentista - implantodontista | confirmado | demo.profissional.cbo-010@gastro.local |
| 011 | Dentista | Cirurgião dentista - odontogeriatra | confirmado | demo.profissional.cbo-011@gastro.local |
| 023 | Dentista | Cirurgião dentista - odontologia do trabalho | confirmado | demo.profissional.cbo-023@gastro.local |
| 026 | Dentista | Cirurgião dentista - odontologia para pacientes com necessidades especiais | confirmado | demo.profissional.cbo-026@gastro.local |
| 012 | Dentista | Cirurgião dentista - odontologista legal | confirmado | demo.profissional.cbo-012@gastro.local |
| 013 | Dentista | Cirurgião dentista - odontopediatra | confirmado | demo.profissional.cbo-013@gastro.local |
| 014 | Dentista | Cirurgião dentista - ortopedista e ortodontista | confirmado | demo.profissional.cbo-014@gastro.local |
| 015 | Dentista | Cirurgião dentista - patologista bucal | confirmado | demo.profissional.cbo-015@gastro.local |
| 016 | Dentista | Cirurgião dentista - periodontista | confirmado | demo.profissional.cbo-016@gastro.local |
| 017 | Dentista | Cirurgião dentista - protesiólogo bucomaxilofacial | confirmado | demo.profissional.cbo-017@gastro.local |
| 018 | Dentista | Cirurgião dentista - protesista | confirmado | demo.profissional.cbo-018@gastro.local |
| 019 | Dentista | Cirurgião dentista - radiologista | confirmado | demo.profissional.cbo-019@gastro.local |
| 020 | Dentista | Cirurgião dentista - reabilitador oral | confirmado | demo.profissional.cbo-020@gastro.local |
| 021 | Dentista | Cirurgião dentista - traumatologista bucomaxilofacial | confirmado | demo.profissional.cbo-021@gastro.local |
| 022 | Dentista | Cirurgião dentista de saúde coletiva | confirmado | demo.profissional.cbo-022@gastro.local |
| 027 | Dentista | Cirurgião-dentista da estratégia de saúde da família | confirmado | demo.profissional.cbo-027@gastro.local |
| 116 | Outra | Contatólogo | confirmado | demo.profissional.cbo-116@gastro.local |
| 104 | Outra | Cuidador de idosos | confirmado | demo.profissional.cbo-104@gastro.local |
| 127 | Outra | Doula | confirmado | demo.profissional.cbo-127@gastro.local |
| 028 | Enfermeiro | Enfermeiro | confirmado | demo.profissional.cbo-028@gastro.local |
| 117 | Outra | Esteticista | confirmado | demo.profissional.cbo-117@gastro.local |
| 109 | Farmacêutico | Farmacêutico | confirmado | demo.profissional.cbo-109@gastro.local |
| 003 | Outra | Físico médico | confirmado | demo.profissional.cbo-003@gastro.local |
| 029 | Fisioterapeuta | Fisioterapeuta geral | confirmado | demo.profissional.cbo-029@gastro.local |
| 031 | Fonoaudiólogo | Fonoaudiólogo | confirmado | demo.profissional.cbo-031@gastro.local |
| 001 | Outra | Geneticista | confirmado | demo.profissional.cbo-001@gastro.local |
| 133 | Médico | Hansenologista | confirmado | demo.profissional.cbo-133@gastro.local |
| 115 | Médico | Imaginologista/Radiologista | confirmado | demo.profissional.cbo-115@gastro.local |
| 102 | Outra | Instrumentador cirúrgico | confirmado | demo.profissional.cbo-102@gastro.local |
| 124 | Massoterapeuta | Massoterapeuta | confirmado | demo.profissional.cbo-124@gastro.local |
| 077 | Médico | Médico neurocirurgião | confirmado | demo.profissional.cbo-077@gastro.local |
| 035 | Médico | Médico acupunturista | confirmado | demo.profissional.cbo-035@gastro.local |
| 038 | Médico | Médico alergista e imunologista | confirmado | demo.profissional.cbo-038@gastro.local |
| 056 | Médico | Médico anatomopatologista | confirmado | demo.profissional.cbo-056@gastro.local |
| 058 | Médico | Médico anestesiologista | confirmado | demo.profissional.cbo-058@gastro.local |
| 040 | Médico | Médico angiologista | confirmado | demo.profissional.cbo-040@gastro.local |
| 083 | Médico | Médico cancerologista cirúrgico | confirmado | demo.profissional.cbo-083@gastro.local |
| 044 | Médico | Médico cancerologista pediátrico | confirmado | demo.profissional.cbo-044@gastro.local |
| 042 | Médico | Médico cardiologista | confirmado | demo.profissional.cbo-042@gastro.local |
| 068 | Médico | Médico cirurgião cardiovascular | confirmado | demo.profissional.cbo-068@gastro.local |
| 084 | Médico | Médico cirurgião da mão | confirmado | demo.profissional.cbo-084@gastro.local |
| 069 | Médico | Médico cirurgião de cabeça e pescoço | confirmado | demo.profissional.cbo-069@gastro.local |
| 070 | Médico | Médico cirurgião do aparelho digestivo | confirmado | demo.profissional.cbo-070@gastro.local |
| 071 | Médico | Médico cirurgião geral | confirmado | demo.profissional.cbo-071@gastro.local |
| 072 | Médico | Médico cirurgião pediátrico | confirmado | demo.profissional.cbo-072@gastro.local |
| 073 | Médico | Médico cirurgião plástico | confirmado | demo.profissional.cbo-073@gastro.local |
| 074 | Médico | Médico cirurgião torácico | confirmado | demo.profissional.cbo-074@gastro.local |
| 085 | Médico | Médico citopatologista | confirmado | demo.profissional.cbo-085@gastro.local |
| 046 | Médico | Médico clínico | confirmado | demo.profissional.cbo-046@gastro.local |
| 054 | Médico | Médico da estratégia de saúde da família | confirmado | demo.profissional.cbo-054@gastro.local |
| 048 | Médico | Médico de família e comunidade | confirmado | demo.profissional.cbo-048@gastro.local |
| 114 | Médico | Médico de Medicina Esportiva | confirmado | demo.profissional.cbo-114@gastro.local |
| 050 | Médico | Médico dermatologista | confirmado | demo.profissional.cbo-050@gastro.local |
| 053 | Médico | Médico do trabalho | confirmado | demo.profissional.cbo-053@gastro.local |
| 067 | Médico | Médico em cirurgia vascular | confirmado | demo.profissional.cbo-067@gastro.local |
| 086 | Médico | Médico em endoscopia | confirmado | demo.profissional.cbo-086@gastro.local |
| 055 | Médico | Médico em medicina de tráfego | confirmado | demo.profissional.cbo-055@gastro.local |
| 057 | Médico | Médico em medicina intensiva | confirmado | demo.profissional.cbo-057@gastro.local |
| 087 | Médico | Médico em medicina nuclear | confirmado | demo.profissional.cbo-087@gastro.local |
| 088 | Médico | Médico em radiologia e diagnóstico por imagem | confirmado | demo.profissional.cbo-088@gastro.local |
| 059 | Médico | Médico endocrinologista e metabologista | confirmado | demo.profissional.cbo-059@gastro.local |
| 060 | Médico | Médico fisiatra | confirmado | demo.profissional.cbo-060@gastro.local |
| 061 | Médico | Médico gastroenterologista | confirmado | demo.profissional.cbo-061@gastro.local |
| 062 | Médico | Médico generalista | confirmado | demo.profissional.cbo-062@gastro.local |
| 063 | Médico | Médico geneticista | confirmado | demo.profissional.cbo-063@gastro.local |
| 064 | Médico | Médico geriatra | confirmado | demo.profissional.cbo-064@gastro.local |
| 075 | Médico | Médico ginecologista e obstetra | confirmado | demo.profissional.cbo-075@gastro.local |
| 065 | Médico | Médico Hematologista | confirmado | demo.profissional.cbo-065@gastro.local |
| 092 | Médico | Médico hemoterapeuta | confirmado | demo.profissional.cbo-092@gastro.local |
| 093 | Médico | Médico hiperbarista | confirmado | demo.profissional.cbo-093@gastro.local |
| 066 | Médico | Médico Homeopata | confirmado | demo.profissional.cbo-066@gastro.local |
| 034 | Médico | Médico infectologista | confirmado | demo.profissional.cbo-034@gastro.local |
| 036 | Médico | Médico legista | confirmado | demo.profissional.cbo-036@gastro.local |
| 076 | Médico | Médico Mastologista | confirmado | demo.profissional.cbo-076@gastro.local |
| 037 | Médico | Médico Nefrologista | confirmado | demo.profissional.cbo-037@gastro.local |
| 094 | Médico | Médico neurofisiologista | confirmado | demo.profissional.cbo-094@gastro.local |
| 039 | Médico | Médico neurologista | confirmado | demo.profissional.cbo-039@gastro.local |
| 041 | Médico | Médico nutrologista | confirmado | demo.profissional.cbo-041@gastro.local |
| 119 | Médico | Médico nutrólogo | confirmado | demo.profissional.cbo-119@gastro.local |
| 078 | Médico | Médico oftalmologista | confirmado | demo.profissional.cbo-078@gastro.local |
| 043 | Médico | Médico oncologista clínico | confirmado | demo.profissional.cbo-043@gastro.local |
| 079 | Médico | Médico ortopedista e traumatologista | confirmado | demo.profissional.cbo-079@gastro.local |
| 080 | Médico | Médico otorrinolaringologista | confirmado | demo.profissional.cbo-080@gastro.local |
| 089 | Médico | Médico patologista | confirmado | demo.profissional.cbo-089@gastro.local |
| 091 | Médico | Médico patologista clínico / medicina laboratorial | confirmado | demo.profissional.cbo-091@gastro.local |
| 045 | Médico | Médico pediatra | confirmado | demo.profissional.cbo-045@gastro.local |
| 047 | Médico | Médico pneumologista | confirmado | demo.profissional.cbo-047@gastro.local |
| 081 | Médico | Médico proctologista | confirmado | demo.profissional.cbo-081@gastro.local |
| 049 | Médico | Médico psiquiatra | confirmado | demo.profissional.cbo-049@gastro.local |
| 090 | Médico | Médico radioterapeuta | confirmado | demo.profissional.cbo-090@gastro.local |
| 051 | Médico | Médico reumatologista | confirmado | demo.profissional.cbo-051@gastro.local |
| 052 | Médico | Médico sanitarista | confirmado | demo.profissional.cbo-052@gastro.local |
| 082 | Médico | Médico urologista | confirmado | demo.profissional.cbo-082@gastro.local |
| 132 | Outra | Médico veterinário | confirmado | demo.profissional.cbo-132@gastro.local |
| 121 | Outra | Musicoterapeuta | confirmado | demo.profissional.cbo-121@gastro.local |
| 120 | Outra | Naturólogo | confirmado | demo.profissional.cbo-120@gastro.local |
| 112 | Médico | Neuropediatra | confirmado | demo.profissional.cbo-112@gastro.local |
| 097 | Psicólogo | Neuropsicólogo | confirmado | demo.profissional.cbo-097@gastro.local |
| 126 | Outra | Neuropsicopedagogo clínico | confirmado | demo.profissional.cbo-126@gastro.local |
| 030 | Nutricionista | Nutricionista | confirmado | demo.profissional.cbo-030@gastro.local |
| 134 | Outra | Obstetriz | confirmado | demo.profissional.cbo-134@gastro.local |
| 108 | Outra | Óptico optometrista | confirmado | demo.profissional.cbo-108@gastro.local |
| 033 | Médico | Ortopedista | confirmado | demo.profissional.cbo-033@gastro.local |
| 118 | Outra | Osteopata | pendente | demo.profissional.cbo-118@gastro.local |
| 002 | Outra | Pesquisador em biologia de microorganismos e parasitas | pendente | demo.profissional.cbo-002@gastro.local |
| 128 | Outra | Podólogo | pendente | demo.profissional.cbo-128@gastro.local |
| 129 | Educador físico | Preparador físico | pendente | demo.profissional.cbo-129@gastro.local |
| 125 | Outra | Profissionais das terapias criativas,equoterápicas e naturológicas | pendente | demo.profissional.cbo-125@gastro.local |
| 130 | Educador físico | Profissional de educação física na saúde | confirmado | demo.profissional.cbo-130@gastro.local |
| 098 | Outra | Psicanalista | pendente | demo.profissional.cbo-098@gastro.local |
| 096 | Psicólogo | Psicólogo clínico | confirmado | demo.profissional.cbo-096@gastro.local |
| 113 | Psicólogo | Psicólogo do Esporte | confirmado | demo.profissional.cbo-113@gastro.local |
| 095 | Outra | Psicopedagogo | pendente | demo.profissional.cbo-095@gastro.local |
| 107 | Outra | Quiropraxista | pendente | demo.profissional.cbo-107@gastro.local |
| 100 | Outra | Técnico de enfermagem | pendente | demo.profissional.cbo-100@gastro.local |
| 101 | Outra | Técnico de enfermagem psiquiátrica | pendente | demo.profissional.cbo-101@gastro.local |
| 111 | Terapeuta holístico | Terapeuta holístico | confirmado | demo.profissional.cbo-111@gastro.local |
| 032 | Terapeuta ocupacional | Terapeuta ocupacional | confirmado | demo.profissional.cbo-032@gastro.local |
| 110 | Outra | Terapeuta ortomolecular | confirmado | demo.profissional.cbo-110@gastro.local |
