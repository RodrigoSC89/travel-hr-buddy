# Mapa do sistema — Nauti One

> Gerado a partir de `src/routes/AppRoutes.tsx`, dos 7 hubs (`src/pages/mega-hubs/`), de `src/lib/hub-absorbed-modules.ts` e de `src/config/sidebar-routes.ts` em 2026-12-12.
> Fonte de dados do catálogo: `src/config/module-catalog.ts` (validado por `tests/unit/config/module-catalog.test.ts`).
> Objetivo: garantir que nenhuma ferramenta se perca ao redesenhar a navegação.

## Resumo

| Item | Quantidade |
|---|---|
| Rotas declaradas em AppRoutes.tsx (inclui `*`) | 483 |
| Redirecionamentos (`<Navigate>`) | 153 |
| Rotas que renderizam página | 330 |
| Rotas de página mapeadas neste documento | 330 |
| Funcionalidades no catálogo | 277 |
| — restritas a administradores (`adminOnly`) | 18 |
| — com item próprio no menu lateral | 62 |
| — acessíveis só por URL | 34 |
| Rotas excluídas do catálogo (login, landing, internas, detalhe) | 30 |

| Área | Funcionalidades |
|---|---|
| Início | 14 |
| Frota e Operações | 47 |
| Manutenção | 26 |
| Tripulação | 37 |
| Compliance | 46 |
| Documentos | 18 |
| Inteligência | 41 |
| Administração | 48 |

Como ler a coluna "Onde fica no menu": `Menu: Grupo › Item` = item do menu lateral atual; `aba X do Hub` = aba (e sub-aba, após ›) dentro de um hub — use `?tab=` (ou `?section=` na Área de Trabalho); `menu Módulos da aba X` = módulo listado no menu suspenso da aba (abre em `?tab=modules&module=<id>`); `só por URL` = não há caminho pela navegação principal.

## Início

Visão geral da operação, painéis executivos, alertas e comunicações.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Visão geral | `/command` | `/command?tab=overview` | Menu: Início › Visão geral; aba Visão Geral da Central de Comando (/command) |
| Operações em tempo real | `/command?tab=operations` | — | Menu: Início › Operações em tempo real; aba Operações da Central de Comando (/command) |
| Painel executivo | `/command?tab=executive` | — | Menu: Início › Painel executivo; aba Executivo da Central de Comando (/command) |
| Painel do CEO | `/command?tab=ceo` | — | aba Executivo › CEO Dashboard da Central de Comando (/command) |
| BI executivo | `/advanced/executive-dashboard` | — | só por URL |
| Meu painel | `/command?tab=my-dashboard` | — | aba Meu Dashboard da Central de Comando (/command) |
| Comunicações | `/command?tab=comms` | `/command?tab=comms-alerts` | aba Comunicações & Alertas › Communications da Central de Comando (/command) |
| Central de alertas | `/command?tab=alerts` | — | aba Comunicações & Alertas › Alerts Center da Central de Comando (/command) |
| Painel unificado | `/world-class` | `/command?tab=modules&module=world-class` | menu Módulos da aba Visão Geral da Central de Comando (/command) |
| Panorama da plataforma | `/world-leadership` | `/command?tab=modules&module=world-leadership` | menu Módulos da aba Visão Geral da Central de Comando (/command) |
| Primeiros passos | `/onboarding` | — | só por URL |
| Tour guiado | `/onboarding-tour` | — | só por URL |
| Assistente de configuração | `/welcome` | `/onboarding/setup` | só por URL |
| Instalar aplicativo | `/install` | — | só por URL (link em Primeiros passos) |

## Frota e Operações

Frota, viagens, portos, contratos, logística, rastreamento e combustível.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Central de operações | `/ops` | `/ops?tab=overview`, `/operations-command`, `/mission-command` | Menu: Frota & Operações › Central de operações; aba Visão Geral do Hub de Operações (/ops) |
| Operações marítimas | `/ops?tab=maritime` | `/ops?tab=maritime-fleet`, `/maritime-command`, `/nautilus-people`, `/crew-management`, `/admin/checklists` | Menu: Frota & Operações › Operações marítimas; aba Marítimo & Frota › Maritime Command do Hub de Operações (/ops) |
| Frota | `/ops?tab=fleet` | `/fleet-command`, `/bridge-link` | Menu: Frota & Operações › Frota; aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Viagens e rotas | `/ops?tab=voyage` | `/ops?tab=voyage-missions`, `/voyage-command` | Menu: Frota & Operações › Viagens e rotas; aba Viagens & Missões › Voyage Center do Hub de Operações (/ops) |
| Missões | `/ops?tab=missions` | — | Menu: Frota & Operações › Missões; aba Viagens & Missões › Mission Control do Hub de Operações (/ops) |
| Logística de viagem | `/ops?tab=logistics` | `/ai/voyage-logistics`, `/ai?tab=all-modules&module=voyage-logistics-ai` | Menu: Frota & Operações › Logística; aba Logística do Hub de Operações (/ops); menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| Contratos de afretamento | `/ops?tab=contracts` | `/charter-party` | Menu: Frota & Operações › Contratos; aba Contratos do Hub de Operações (/ops) |
| Biblioteca de cláusulas | `/ops?tab=clause-library` | — | aba Contratos › Clause Library do Hub de Operações (/ops) |
| Programação de atracação | `/ops?tab=port-ops` | `/berth-scheduling` | Menu: Frota & Operações › Operações portuárias; Menu: Frota & Operações › Programação de atracação; aba Porto & STS › Berth Scheduling do Hub de Operações (/ops) |
| Barging e STS | `/barging-lightering` | — | Menu: Frota & Operações › Barging / STS; aba Porto & STS › STS / Barging do Hub de Operações (/ops) |
| Trading e risco | `/ops?tab=trading` | `/trading-risk` | Menu: Frota & Operações › Trading e risco; aba Trading & Risco do Hub de Operações (/ops) |
| Validação de noon report | `/ops?tab=noon-validation` | — | aba Operações de Campo › Noon Report IA do Hub de Operações (/ops) |
| Qualidade do combustível | `/ops?tab=fuel-quality` | — | aba Operações de Campo › Fuel Quality do Hub de Operações (/ops) |
| Operações comerciais | `/commercial-ops` | `/ops?tab=modules&module=commercial-ops` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Laytime e demurrage | `/laytime-demurrage` | `/ops?tab=modules&module=laytime-demurrage` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Faturamento de frete | `/freight-invoicing` | `/ops?tab=modules&module=freight-invoicing` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Estimativa de viagem | `/voyage-estimate` | `/ops?tab=modules&module=voyage-estimate` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Time charter | `/tc-charter` | `/ops?tab=modules&module=tc-charter` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Central de afretamento | `/chartering-hub` | `/ops?tab=modules&module=chartering-hub` | menu Módulos da aba Contratos do Hub de Operações (/ops) |
| Resultado por viagem | `/voyage-pnl` | `/ops?tab=modules&module=voyage-pnl` | menu Módulos da aba Viagens & Missões › Voyage Center do Hub de Operações (/ops) |
| Otimizador de viagem | `/voyage-optimizer` | `/ops?tab=modules&module=voyage-optimizer` | menu Módulos da aba Viagens & Missões › Voyage Center do Hub de Operações (/ops) |
| KPIs por embarcação | `/vessel-kpi` | `/ops?tab=modules&module=vessel-kpi` | menu Módulos da aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Benchmarking da frota | `/fleet-benchmarking` | `/ops?tab=modules&module=fleet-benchmarking` | menu Módulos da aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Operações de bunker | `/bunker-operations` | `/ops?tab=modules&module=bunker-operations` | menu Módulos da aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Otimização de bunker | `/bunker-optimization-engine` | `/ops?tab=modules&module=bunker-optimization` | menu Módulos da aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Velocidade e trim | `/advanced/bunker-optimization` | — | só por URL |
| Combustível e ROB | `/maintenance?tab=fuel` | `/maintenance?tab=environment`, `/fuel-management`, `/ops?tab=modules&module=fuel-management` | Menu: Manutenção › Combustível e ROB; aba Combustível & Meio Ambiente › Fuel & ROB do Hub de Manutenção (/maintenance); menu Módulos da aba Marítimo & Frota › Fleet Command do Hub de Operações (/ops) |
| Meteorologia marítima | `/weather-maritime` | `/flight-tracker`, `/noaa-weather`, `/opensky-flights`, `/earthquake-monitor`, `/ops?tab=modules&module=weather-maritime` | menu Módulos da aba Marítimo & Frota › Maritime Command do Hub de Operações (/ops) |
| Roteamento meteorológico | `/weather-routing` | `/ops?tab=modules&module=weather-routing` | menu Módulos da aba Marítimo & Frota › Maritime Command do Hub de Operações (/ops) |
| Inteligência portuária | `/port-api` | `/ops?tab=modules&module=port-api` | menu Módulos da aba Marítimo & Frota › Maritime Command do Hub de Operações (/ops) |
| Plano de estiva | `/stowage-plan` | `/ops?tab=modules&module=stowage-plan` | menu Módulos da aba Logística do Hub de Operações (/ops) |
| Planejamento de carga | `/advanced-cargo` | `/ops?tab=modules&module=advanced-cargo` | menu Módulos da aba Logística do Hub de Operações (/ops) |
| Planejamento de carga IA | `/advanced/cargo-planning` | — | só por URL |
| Análise de contratos | `/enterprise/contract-analysis` | `/compliance?tab=modules&module=contract-analysis` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Cláusulas de risco | `/enterprise/risk-clauses` | `/compliance?tab=modules&module=risk-clauses` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Custos portuários | `/port-costs` | `/ops?tab=modules&module=port-costs` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Análise de noon reports | `/noon-report-analytics` | `/ops?tab=modules&module=noon-report-analytics` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Calendário operacional | `/operational-calendar` | `/ops?tab=modules&module=operational-calendar` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Gêmeo digital da frota | `/command?tab=digital-twin` | — | Menu: Início › Gêmeo digital da frota; aba Gêmeo Digital da Central de Comando (/command) |
| Central de rastreamento | `/tracking` | `/tracking?tab=overview`, `/telemetria`, `/telemetria-command` | Menu: Rastreamento › Central de rastreamento; aba Visão Geral do Hub de Rastreamento (/tracking) |
| Mapa ao vivo | `/tracking?tab=live-map` | `/vessel-tracking`, `/tracking/gnss-live` | aba Mapa ao Vivo do Hub de Rastreamento (/tracking) |
| Rastreamento em tempo real | `/tracking?tab=realtime` | `/tracking?tab=fleet-tracking` | Menu: Rastreamento › Tempo real; aba Rastreamento de Frota › Real-time do Hub de Rastreamento (/tracking) |
| Frota via AIS | `/tracking?tab=ais` | `/ais-tracker-page`, `/intelligence/competitive` | Menu: Rastreamento › Frota via AIS; aba Rastreamento de Frota › AIS Fleet do Hub de Rastreamento (/tracking) |
| Comunicação satelital | `/tracking?tab=satcom` | `/satcom-dashboard` | Menu: Rastreamento › Comunicação satelital; aba SATCOM do Hub de Rastreamento (/tracking) |
| Meteorologia com IA | `/tracking?tab=weather` | `/advanced/weather-intelligence` | Menu: Rastreamento › Meteorologia; aba Clima & Preditivo › Weather AI do Hub de Rastreamento (/tracking) |
| Cercas geográficas | `/tracking?tab=geofencing` | — | aba Geofencing & Alertas › Geofencing do Hub de Rastreamento (/tracking) |
| Alertas de rastreamento | `/tracking?tab=alerts` | — | Menu: Rastreamento › Alertas; aba Geofencing & Alertas › Alerts do Hub de Rastreamento (/tracking) |

## Manutenção

Manutenção planejada e preditiva, docagem, peças, emissões e MARPOL.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Central de manutenção | `/maintenance` | `/maintenance?tab=overview`, `/maintenance-command` | Menu: Manutenção › Central de manutenção; aba Visão Geral do Hub de Manutenção (/maintenance) |
| Calendário PMS | `/maintenance?tab=planning` | — | aba PMS & Planejamento do Hub de Manutenção (/maintenance) |
| Gantt de manutenção | `/maintenance?tab=gantt` | — | aba PMS & Planejamento › Gantt Chart do Hub de Manutenção (/maintenance) |
| Árvore de equipamentos | `/maintenance?tab=equipment` | — | aba Equipamentos do Hub de Manutenção (/maintenance) |
| Manutenção por condição | `/maintenance?tab=cbm` | — | aba Equipamentos › CBM do Hub de Manutenção (/maintenance) |
| Diário de sensores | `/maintenance?tab=sensor-logbook` | — | aba Equipamentos › Sensor Logbook do Hub de Manutenção (/maintenance) |
| Estoque de peças | `/maintenance?tab=spare-parts` | — | aba Peças Sobressalentes do Hub de Manutenção (/maintenance) |
| Vistorias de classe | `/maintenance?tab=surveys` | — | aba Vistorias & Preditiva do Hub de Manutenção (/maintenance) |
| Controle de vistorias | `/class-surveys` | — | só por URL |
| Manutenção preditiva | `/maintenance?tab=predictive` | `/predictive-maintenance`, `/predictive-telemetry`, `/tracking?tab=predictive` | Menu: Manutenção › Manutenção preditiva; aba Vistorias & Preditiva › Predictive do Hub de Manutenção (/maintenance) |
| Docagem | `/maintenance?tab=drydock` | — | Menu: Manutenção › Docagem; aba Docagem Seca do Hub de Manutenção (/maintenance) |
| Trim e propulsão | `/maintenance?tab=trim-propulsion` | `/trim-propulsion` | Menu: Manutenção › Trim e propulsão; aba Trim & Propulsão do Hub de Manutenção (/maintenance) |
| MARPOL e resíduos | `/maintenance?tab=waste-marpol` | `/waste-management`, `/advanced/marpol-tracker`, `/compliance?standard=marpol` | Menu: Manutenção › MARPOL e resíduos; aba Combustível & Meio Ambiente › MARPOL & Waste do Hub de Manutenção (/maintenance) |
| Emissões (ESG) | `/maintenance?tab=esg` | `/esg-emissions`, `/compliance?tab=modules&module=esg-emissions` | Menu: Manutenção › Emissões (ESG); aba Combustível & Meio Ambiente › ESG Emissions do Hub de Manutenção (/maintenance); menu Módulos da aba Scorecard & KPIs › Scorecard do Hub de Compliance (/compliance) |
| Gêmeo digital do navio | `/maintenance?tab=digital-twin` | `/digital-twin`, `/advanced/digital-twin-3d` | Menu: Manutenção › Gêmeo digital do navio; aba Gêmeo Digital do Hub de Manutenção (/maintenance) |
| Catálogo de peças | `/spare-parts` | `/maintenance?tab=modules&module=spare-parts` | menu Módulos da aba Equipamentos do Hub de Manutenção (/maintenance) |
| Catálogo IMPA | `/impa-spare-parts` | `/maintenance?tab=modules&module=impa-spare-parts` | menu Módulos da aba Equipamentos do Hub de Manutenção (/maintenance) |
| Marketplace de peças | `/spare-parts-marketplace` | `/maintenance?tab=modules&module=spare-parts-marketplace` | menu Módulos da aba Equipamentos do Hub de Manutenção (/maintenance) |
| Garantias | `/warranty-claims` | `/maintenance?tab=modules&module=warranty-claims` | menu Módulos da aba Equipamentos do Hub de Manutenção (/maintenance) |
| Horímetros | `/running-hours` | `/maintenance?tab=modules&module=running-hours` | menu Módulos da aba PMS & Planejamento do Hub de Manutenção (/maintenance) |
| Plano de manutenção (PMS) | `/pms-hub` | `/maintenance?tab=modules&module=pms-hub` | menu Módulos da aba PMS & Planejamento do Hub de Manutenção (/maintenance) |
| Avaliação CAP | `/cap-assessment` | `/maintenance?tab=modules&module=cap-assessment` | menu Módulos da aba Vistorias & Preditiva do Hub de Manutenção (/maintenance) |
| EU ETS | `/eu-ets` | `/compliance?tab=modules&module=eu-ets` | menu Módulos da aba Scorecard & KPIs › Scorecard do Hub de Compliance (/compliance) |
| Índice de sustentabilidade | `/sustainability-score` | `/compliance?tab=modules&module=sustainability-score` | menu Módulos da aba Scorecard & KPIs › Scorecard do Hub de Compliance (/compliance) |
| Eficiência energética | `/energy-efficiency` | `/ops?tab=modules&module=energy-efficiency` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Créditos de carbono | `/workbench?section=carbon-trading` | — | aba Compras & ESG › Carbon Trading da Área de Trabalho (/workbench) |

## Tripulação

Tripulantes, RH, escalas, certificados STCW, folha, bem-estar e treinamento.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Gestão de tripulação | `/workbench?section=people` | `/workbench/people` | Menu: Tripulação › Pessoas e tripulação; aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Escala da tripulação | `/workbench?section=crew-schedule` | — | aba Pessoas › Schedule da Área de Trabalho (/workbench) |
| Banco de tripulantes | `/workbench?section=crew-pool` | — | aba Pessoas › Crew Pool da Área de Trabalho (/workbench) |
| Controle de vistos | `/workbench?section=visa-tracker` | — | aba Pessoas › Visa Tracker da Área de Trabalho (/workbench) |
| Remessas a familiares | `/workbench?section=allotment` | — | aba Finanças › Allotment da Área de Trabalho (/workbench) |
| Agências de manning | `/ops?tab=manning` | `/ops?tab=field-ops` | aba Operações de Campo › Manning Agents do Hub de Operações (/ops) |
| Painel de RH | `/hr-dashboard` | `/hr/dashboard`, `/hr/employees`, `/hr/admissions`, `/hr/vacations`, `/workbench?section=modules&module=hr-dashboard` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Análise de pessoas | `/people-analytics` | `/hr/analytics`, `/workbench?section=modules&module=people-analytics` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Recrutamento | `/recruitment` | `/workbench?section=modules&module=recruitment` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Portal do colaborador | `/employee-portal` | `/portal-colaborador`, `/workbench?section=modules&module=employee-portal` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Assistente de RH | `/hr-chatbot` | `/hr/chatbot`, `/assistente-rh`, `/workbench?section=modules&module=hr-chatbot` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Admissão digital | `/hr-ocr` | `/hr/document-ocr`, `/admissao-digital`, `/workbench?section=modules&module=hr-ocr` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Previsão de turnover | `/hr-turnover` | `/hr/turnover`, `/hr/turnover-prediction`, `/predicao-turnover`, `/workbench?section=modules&module=hr-turnover` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Bem-estar da tripulação | `/crew-wellness` | `/intelligence/wellness`, `/workbench?section=modules&module=crew-wellness` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Índice de bem-estar IA | `/advanced/crew-wellness-ai` | — | só por URL |
| Rotação e embarque | `/crew-rotation` | `/workbench?section=modules&module=crew-rotation` | Menu: Tripulação › Rotação e embarque; menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Planejamento de tripulação | `/crew-planning` | `/workbench?section=modules&module=crew-planning` | Menu: Tripulação › Planejamento de tripulação; menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Avaliação de desempenho | `/crew-appraisal` | `/workbench?section=modules&module=crew-appraisal` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Competências e certificações | `/crew-competency` | `/workbench?section=modules&module=crew-competency` | Menu: Tripulação › Competências e certificações; menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Troca de tripulação | `/crew-change` | `/workbench?section=modules&module=crew-change` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Cofre de documentos | `/crew-document-vault` | `/workbench?section=modules&module=crew-document-vault` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Marketplace de tripulantes | `/crew-marketplace` | `/workbench?section=modules&module=crew-marketplace` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Match de tripulantes | `/enterprise/crew-matching` | `/enterprise/talent-pool`, `/workbench?section=modules&module=crew-matching` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Enfermaria de bordo | `/medical-infirmary` | `/enfermaria-digital`, `/workbench?section=modules&module=medical-infirmary` | menu Módulos da aba Pessoas › Crew Management da Área de Trabalho (/workbench) |
| Folha de pagamento | `/payroll` | `/hr/payroll`, `/folha-pagamento`, `/workbench?section=modules&module=payroll` | menu Módulos da aba Finanças › Finance Command da Área de Trabalho (/workbench) |
| Folha marítima | `/crew-payroll` | `/workbench?section=modules&module=crew-payroll` | menu Módulos da aba Finanças › Finance Command da Área de Trabalho (/workbench) |
| Controle de ponto | `/time-tracking` | `/controle-ponto`, `/workbench?section=modules&module=time-tracking` | menu Módulos da aba Finanças › Finance Command da Área de Trabalho (/workbench) |
| Viagens da tripulação | `/crew-travel` | `/workbench?section=modules&module=crew-travel` | menu Módulos da aba Viagens › Travel Command da Área de Trabalho (/workbench) |
| Agendador de tripulação | `/crew-scheduler` | `/ops?tab=modules&module=crew-scheduler` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Academia e treinamentos | `/nautilus-academy` | `/dp-intelligence`, `/workbench?section=modules&module=nautilus-academy` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Treinamento SOLAS/ISPS | `/solas-isps-training` | `/workbench?section=modules&module=solas-isps-training` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Treinamento em realidade virtual | `/advanced/vr-training` | — | só por URL |
| STCW e MLC | `/stcw-mlc` | `/compliance?tab=modules&module=stcw-mlc` | menu Módulos da aba Hub de Compliance do Hub de Compliance (/compliance) |
| Previsão de fadiga | `/crew-fatigue-predictor` | `/tracking?tab=modules&module=crew-fatigue-predictor` | menu Módulos da aba Geofencing & Alertas › Alerts do Hub de Rastreamento (/tracking) |
| Risco de fadiga | `/enterprise/fatigue-risk` | `/compliance?tab=modules&module=fatigue-risk` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Wearables da tripulação | `/iot-wearables` | `/tracking?tab=modules&module=iot-wearables` | menu Módulos da aba Visão Geral do Hub de Rastreamento (/tracking) |
| Gamificação | `/gamification` | `/command?tab=modules&module=gamification` | menu Módulos da aba Executivo da Central de Comando (/command) |

## Compliance

Auditorias, ISM, MLC, PEOTRAM, SGSO, SIRE, riscos e não conformidades.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Central de compliance | `/compliance` | `/compliance?tab=hub`, `/compliance-roadmap`, `/compliance-dashboard` | Menu: Compliance › Central de compliance; aba Hub de Compliance do Hub de Compliance (/compliance) |
| Auditorias marítimas | `/compliance?tab=audits` | — | Menu: Compliance › Auditorias marítimas; aba 12 Auditorias do Hub de Compliance (/compliance) |
| Fluxo de auditoria | `/compliance?tab=audit-workflow` | — | aba Fluxo de Auditoria do Hub de Compliance (/compliance) |
| Indicadores de compliance | `/compliance?tab=scorecard` | `/compliance-executive`, `/executive-compliance` | Menu: Compliance › Indicadores (scorecard); aba Scorecard & KPIs › Scorecard do Hub de Compliance (/compliance) |
| KPIs ISM | `/compliance?tab=ism-kpi` | — | aba Scorecard & KPIs › ISM KPIs do Hub de Compliance (/compliance) |
| Agentes de auditoria | `/compliance?tab=audit-agents` | `/audit-agents` | Menu: Compliance › Agentes de auditoria; aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Certificados do navio | `/compliance?tab=certificates` | `/diagnostic-certificates` | Menu: Compliance › Certificados; aba Certificados do Hub de Compliance (/compliance) |
| Matriz de risco | `/compliance?tab=risk-matrix` | `/compliance?tab=risk-safety`, `/diagnostic-dashboard` | Menu: Compliance › Matriz de risco; aba Risco & Segurança › Risk Matrix do Hub de Compliance (/compliance) |
| Não conformidades e CAPAs | `/compliance?tab=ncs-capas` | `/diagnostic-ncs` | Menu: Compliance › Não conformidades e CAPAs; aba Risco & Segurança › NCs & CAPAs do Hub de Compliance (/compliance) |
| Bloqueio e etiquetagem | `/compliance?tab=loto` | — | aba Risco & Segurança › LOTO do Hub de Compliance (/compliance) |
| Análise de risco (JSA) | `/compliance?tab=jsa` | — | aba Risco & Segurança › JSA do Hub de Compliance (/compliance) |
| Regulamentações | `/compliance?tab=regulations` | `/diagnostic-reports` | Menu: Compliance › Regulamentações; aba Regulamentos & Segurança › Regulations do Hub de Compliance (/compliance) |
| SIRE 2.0 | `/compliance?tab=sire2` | `/sire2-vetting` | aba Regulamentos & Segurança › SIRE 2.0 do Hub de Compliance (/compliance) |
| Auditoria PEO-DP | `/compliance?standard=peo-dp` | `/peo-dp` | aba 12 Auditorias › cartão peo-dp do Hub de Compliance (/compliance) |
| Auditoria PEOTRAM | `/compliance?standard=peotram` | — | aba 12 Auditorias › cartão peotram do Hub de Compliance (/compliance) |
| Auditoria ISM Code | `/compliance?standard=ism` | — | aba 12 Auditorias › cartão ism do Hub de Compliance (/compliance) |
| Painel ISM Code | `/ism-code` | — | só por URL (botão de ação rápida (QuickActionFAB)) |
| Auditoria ISPS Code | `/compliance?standard=isps` | — | aba 12 Auditorias › cartão isps do Hub de Compliance (/compliance) |
| Inspeção SOLAS | `/compliance?standard=solas` | `/solas-inspection`, `/solas-lsa-ffe` | aba 12 Auditorias › cartão solas do Hub de Compliance (/compliance) |
| Inspeção Pre-OVID | `/compliance?standard=pre-ovid` | `/pre-ovid`, `/pre-ovid-inspection` | aba 12 Auditorias › cartão pre-ovid do Hub de Compliance (/compliance) |
| Inspeção MLC 2006 | `/compliance?standard=pre-mlc` | `/mlc-inspection` | aba 12 Auditorias › cartão pre-mlc do Hub de Compliance (/compliance) |
| Pacote PSC | `/compliance?standard=psc` | `/psc-package` | aba 12 Auditorias › cartão psc do Hub de Compliance (/compliance) |
| Prontidão PSC | `/advanced/psc-readiness` | — | só por URL |
| Histórico PSC | `/psc-history` | `/compliance?tab=modules&module=psc-history` | menu Módulos da aba Risco & Segurança › NCs & CAPAs do Hub de Compliance (/compliance) |
| SGSO (ANP) | `/compliance?standard=sgso` | `/sgso` | aba 12 Auditorias › cartão sgso do Hub de Compliance (/compliance) |
| Relatório SGSO | `/sgso/report` | — | só por URL (link na página SGSO) |
| Inspeção Pre-SIRE | `/compliance?standard=pre-sire` | `/pre-sire`, `/pre-sire-2` | aba 12 Auditorias › cartão pre-sire do Hub de Compliance (/compliance) |
| Autoavaliação TMSA | `/compliance?standard=tmsa` | `/tmsa`, `/tmsa-assessment` | aba 12 Auditorias › cartão tmsa do Hub de Compliance (/compliance) |
| LVS Petrobras | `/lvs-aceitacao-petrobras` | `/compliance?tab=modules&module=lvs-petrobras` | menu Módulos da aba Hub de Compliance do Hub de Compliance (/compliance) |
| Incidentes QHSE | `/qhse-incidents` | `/compliance?tab=modules&module=qhse-incidents` | menu Módulos da aba Hub de Compliance do Hub de Compliance (/compliance) |
| Investigação de incidentes | `/advanced/incident-investigation` | — | só por URL |
| Bandeira e IMO FAL | `/flag-state` | `/imo-fal`, `/compliance?tab=modules&module=flag-state` | menu Módulos da aba Hub de Compliance do Hub de Compliance (/compliance) |
| Radar regulatório | `/regulatory-radar` | `/compliance?tab=modules&module=regulatory-radar` | menu Módulos da aba Hub de Compliance do Hub de Compliance (/compliance) |
| Permissão de trabalho | `/permit-to-work` | `/compliance?tab=modules&module=permit-to-work` | menu Módulos da aba Risco & Segurança › Risk Matrix do Hub de Compliance (/compliance) |
| Vetting de navios | `/ship-vetting` | `/compliance?tab=modules&module=ship-vetting` | menu Módulos da aba Risco & Segurança › Risk Matrix do Hub de Compliance (/compliance) |
| Certificados em blockchain | `/blockchain-compliance` | `/advanced/blockchain-certificates`, `/compliance?tab=modules&module=blockchain-compliance` | menu Módulos da aba Certificados do Hub de Compliance (/compliance) |
| Pacote de evidências | `/evidence-pack` | `/compliance?tab=modules&module=evidence-pack` | menu Módulos da aba Certificados do Hub de Compliance (/compliance) |
| Inspeção visual por IA | `/computer-vision-inspector` | `/compliance?tab=modules&module=computer-vision` | menu Módulos da aba Regulamentos & Segurança › Security do Hub de Compliance (/compliance) |
| Chat de auditoria | `/audit-ai-chat` | `/compliance?tab=modules&module=audit-ai-chat` | menu Módulos da aba IA Compliance do Hub de Compliance (/compliance) |
| Avaliação OCIMF | `/enterprise/ocimf-assessment` | `/compliance?tab=modules&module=ocimf-assessment` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Análise TMSA | `/enterprise/tmsa-analytics` | `/compliance?tab=modules&module=tmsa-analytics` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Horas de trabalho MLC | `/enterprise/mlc-hours` | `/compliance?tab=modules&module=mlc-hours` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Previsão de compliance | `/enterprise/compliance-predictor` | `/compliance?tab=modules&module=compliance-predictor` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Previsão de NCs | `/enterprise/nc-prediction` | `/compliance?tab=modules&module=nc-prediction` | menu Módulos da aba 10 Agentes IA do Hub de Compliance (/compliance) |
| Painel de qualidade | `/quality-dashboard` | `/command?tab=modules&module=quality-dashboard` | menu Módulos da aba Visão Geral da Central de Comando (/command) |
| Gestão do SGSO (admin) | `/admin/sgso` | — | só por URL |

## Documentos

Documentos, modelos, checklists, relatórios, OCR e exportações.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Central de documentos | `/workbench?section=docs` | `/workbench`, `/documents`, `/docs`, `/knowledge-hub`, `/documentation`, `/ai-journaling`, `/intelligence/documents` | Menu: Gestão & Documentos › Documentos; aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Controle de versões | `/workbench?section=docs-control` | — | aba Documentos › Version Control da Área de Trabalho (/workbench) |
| Repositório de compliance | `/diagnostic-documents` | — | só por URL |
| Modelos de documentos | `/templates` | `/workbench?section=modules&module=templates` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Fluxo de documentos | `/document-workflow` | `/workbench?section=modules&module=document-workflow` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Central de exportação | `/export-center` | `/workbench?section=modules&module=export-center` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Central de relatórios | `/reports-command` | `/reports`, `/workbench?section=modules&module=reports-command` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Relatórios avançados | `/premium-reports` | `/workbench?section=modules&module=premium-reports` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Leitura de documentos (OCR) | `/ai?tab=ocr` | `/enterprise/ocr-center`, `/enterprise/document-processor`, `/workbench?section=modules&module=ocr-center` | aba Inteligência › OCR Center do Hub de IA (/ai); menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Construtor de formulários | `/enterprise/forms-builder` | `/workbench?section=modules&module=forms-builder` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Construtor de checklists | `/enterprise/checklists-builder` | `/workbench?section=modules&module=checklists-builder` | menu Módulos da aba Documentos › Document Center da Área de Trabalho (/workbench) |
| Fórum e conhecimento | `/ops?tab=forum` | `/forum-knowledge` | Menu: Frota & Operações › Fórum e conhecimento; aba Fórum do Hub de Operações (/ops) |
| Documentos (admin) (admin) | `/admin/documents` | — | só por URL |
| Editor de documentos IA (admin) | `/admin/documents/ai` | — | só por URL |
| Modelos com IA (admin) | `/admin/documents/ai/templates` | — | só por URL |
| Gestão de modelos (admin) | `/admin/templates` | — | só por URL |
| Painel de checklists (admin) | `/admin/checklists/dashboard` | — | só por URL |
| Assistente de relatórios (admin) | `/admin/reports/assistant` | — | só por URL |

## Inteligência

Central de IA, agentes, assistentes, análises e otimização.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Central de IA | `/ai` | `/ai?tab=hub`, `/ai-hub`, `/nauti-command`, `/revolutionary-ai`, `/revolutionary-features`, `/ai-ops/logs`, `/intelligence/blockchain`, `/ai-operations-center` | Menu: Inteligência Artificial › Central de IA; aba Hub de IA do Hub de IA (/ai) |
| Agentes de IA | `/ai?tab=agents` | `/ai?tab=health` | Menu: Inteligência Artificial › Agentes; aba Agentes do Hub de IA (/ai) |
| Chat com IA | `/ai?tab=chat` | `/ai?tab=chat-voice` | Menu: Inteligência Artificial › Chat e voz; aba Chat & Voz › Chat IA do Hub de IA (/ai) |
| Comandos de voz | `/ai?tab=voice` | `/advanced/voice-commands` | aba Chat & Voz › Voice Assistant do Hub de IA (/ai) |
| Copiloto de voz | `/voice-copilot` | `/ai?tab=all-modules&module=voice-copilot` | menu Módulos da aba Chat & Voz do Hub de IA (/ai) |
| Consenso entre agentes | `/ai?tab=consensus` | `/ai?tab=swarm` | Menu: Inteligência Artificial › Operações com enxame de agentes; aba Operações Swarm › Consensus do Hub de IA (/ai) |
| Memória dos agentes | `/ai?tab=memory` | — | aba Operações Swarm › Memory do Hub de IA (/ai) |
| Monitoramento proativo | `/ai?tab=monitoring` | — | aba Operações Swarm › Monitoring do Hub de IA (/ai) |
| Automações (workflows) | `/ai?tab=workflows` | `/workflow-command` | Menu: Inteligência Artificial › Automações (workflows); aba Workflows do Hub de IA (/ai) |
| Módulos de IA | `/ai?tab=modules` | `/ai-modules` | Menu: Inteligência Artificial › Módulos de IA; aba 11 Módulos do Hub de IA (/ai) |
| Assistente de conhecimento | `/ai?tab=rag` | `/ai?tab=intelligence`, `/enterprise/rag-assistant` | aba Inteligência › RAG Assistant do Hub de IA (/ai) |
| Análises de IA | `/ai?tab=analytics` | `/ai-analytics` | Menu: Inteligência Artificial › Análises; aba Analytics › Dashboard do Hub de IA (/ai) |
| Métricas dos agentes | `/ai?tab=agent-analytics` | — | aba Analytics › Agent Metrics do Hub de IA (/ai) |
| Observabilidade de IA | `/ai?tab=observability` | `/ai-observability` | aba Analytics › Observability do Hub de IA (/ai) |
| Insights preditivos | `/ai?tab=predictive` | — | aba Preditivo do Hub de IA (/ai) |
| Trilha de auditoria IA | `/ai-audit` | `/ai?tab=all-modules&module=ai-audit` | menu Módulos da aba Hub de IA do Hub de IA (/ai) |
| Central de otimização | `/optimization-dashboard` | `/intelligence/opec`, `/ai?tab=all-modules&module=optimization` | menu Módulos da aba Hub de IA do Hub de IA (/ai) |
| Otimização unificada | `/unified-optimization` | `/ai?tab=all-modules&module=unified-optimization` | menu Módulos da aba Hub de IA do Hub de IA (/ai) |
| Orquestração de agentes | `/agent-orchestration` | `/ai?tab=all-modules&module=agent-orchestration` | menu Módulos da aba Agentes do Hub de IA (/ai) |
| Motores de IA | `/ai-enterprise-engines` | `/ai?tab=all-modules&module=ai-enterprise-engines` | menu Módulos da aba Agentes do Hub de IA (/ai) |
| Central de analytics | `/analytics-command` | `/analytics`, `/ops?tab=modules&module=analytics-command` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| IA de segurança | `/ai/safety-incident` | `/ai?tab=all-modules&module=safety-incident-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de estoque | `/ai/inventory-spares` | `/ai?tab=all-modules&module=inventory-spares-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de compliance | `/compliance-ai` | `/ai?tab=all-modules&module=compliance-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA ambiental | `/environmental-ai` | `/ai?tab=all-modules&module=environmental-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de qualidade | `/quality-ai` | `/ai?tab=all-modules&module=quality-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA jurídica | `/contract-legal-ai` | `/ai?tab=all-modules&module=contract-legal-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de sinistros | `/insurance-claims-ai` | `/ai?tab=all-modules&module=insurance-claims-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de tripulação | `/crewing-payroll-ai` | `/ai?tab=all-modules&module=crewing-payroll-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA de relatórios | `/reporting-analytics-ai` | `/ai?tab=all-modules&module=reporting-analytics-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| IA offline | `/mobile-offline-ai` | `/ai?tab=all-modules&module=mobile-offline-ai` | menu Módulos da aba 11 Módulos do Hub de IA (/ai) |
| Copiloto do comando | `/command?tab=ai-copilot` | — | Menu: Início › Copiloto IA; aba IA Copiloto da Central de Comando (/command) |
| Copiloto de operações | `/ops?tab=ai-copilot` | — | aba IA Copiloto do Hub de Operações (/ops) |
| IA de manutenção | `/maintenance?tab=ai-hub` | — | aba IA Hub do Hub de Manutenção (/maintenance) |
| IA de rastreamento | `/tracking?tab=ai-copilot` | — | aba IA Hub do Hub de Rastreamento (/tracking) |
| Assistente de compliance | `/compliance?tab=ai-hub` | — | aba IA Compliance do Hub de Compliance (/compliance) |
| IA de pessoas | `/workbench?section=ai-crew` | `/workbench?section=ai-hub` | aba IA Hub › Crew AI da Área de Trabalho (/workbench) |
| IA de finanças | `/workbench?section=ai-finance` | — | aba IA Hub › Finance AI da Área de Trabalho (/workbench) |
| IA de documentos | `/workbench?section=ai-docs` | — | aba IA Hub › Docs AI da Área de Trabalho (/workbench) |
| Assistente administrativo (admin) | `/admin/assistant` | — | só por URL |
| Histórico do assistente (admin) | `/admin/assistant/logs` | — | só por URL |

## Administração

Usuários, permissões, integrações, sistema, finanças, compras e viagens corporativas.

| Funcionalidade | Endereço principal | Outros endereços | Onde fica no menu |
|---|---|---|---|
| Configurações | `/workbench?section=system` | `/settings`, `/billing`, `/billing-portal`, `/planos` | Menu: Gestão & Documentos › Sistema e preferências; aba Sistema da Área de Trabalho (/workbench) |
| Segurança da conta | `/settings/security` | — | só por URL |
| Finanças e contabilidade | `/workbench?section=finance` | `/voyage-accounting`, `/ops?tab=modules&module=voyage-accounting` | Menu: Gestão & Documentos › Finanças; aba Finanças › Finance Command da Área de Trabalho (/workbench); menu Módulos da aba Viagens & Missões › Voyage Center do Hub de Operações (/ops) |
| Aprovações | `/workbench?section=approvals` | — | aba Finanças › Approvals da Área de Trabalho (/workbench) |
| Viagens corporativas | `/workbench?section=travel` | — | Menu: Tripulação › Viagens da tripulação; aba Viagens › Travel Command da Área de Trabalho (/workbench) |
| Roteiros de viagem | `/workbench?section=itinerary` | — | aba Viagens › Itinerário da Área de Trabalho (/workbench) |
| Avaliação de fornecedores | `/workbench?section=supplier-score` | `/workbench?section=procurement` | Menu: Gestão & Documentos › Compras e fornecedores; aba Compras & ESG › Supplier Scorecard da Área de Trabalho (/workbench) |
| Conciliação de faturas | `/invoice-auto-matching` | — | Menu: Gestão & Documentos › Conciliação de faturas; aba Compras & ESG › Invoice Matching da Área de Trabalho (/workbench) |
| Portal do fornecedor | `/supplier-portal` | — | Menu: Gestão & Documentos › Portal do fornecedor; aba Compras & ESG › Supplier Portal da Área de Trabalho (/workbench) |
| Devolução de materiais | `/return-goods` | — | Menu: Gestão & Documentos › Devolução de materiais; aba Compras & ESG › Return Goods da Área de Trabalho (/workbench) |
| Compras | `/procurement` | `/ops?tab=modules&module=procurement` | menu Módulos da aba Logística do Hub de Operações (/ops) |
| Orçamento e OPEX | `/budget-opex` | `/ops?tab=modules&module=budget-opex` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Distribuição de pool | `/pool-distribution` | `/ops?tab=modules&module=pool-distribution` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Pools ativos | `/pool-distribution-hub` | — | só por URL |
| Seguro P&I | `/insurance-pi` | `/ops?tab=modules&module=insurance-pi` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Sinistros P&I | `/pi-claims` | `/ops?tab=modules&module=pi-claims` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Finanças da empresa | `/company-financials` | `/ops?tab=modules&module=company-financials` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Finanças e compras IA | `/finance-ai` | `/finance-procurement-ai`, `/ops?tab=modules&module=finance-ai` | menu Módulos da aba Visão Geral do Hub de Operações (/ops) |
| Usuários | `/users` | `/workbench?section=modules&module=users` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Integrações | `/integrations` | `/api-gateway`, `/workbench?section=modules&module=integrations-center` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Central de APIs | `/integracoes/api-center` | `/workbench?section=modules&module=api-center` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Monitor de APIs | `/integracoes/api-monitor` | `/workbench?section=modules&module=api-monitor` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Portal do desenvolvedor | `/api-portal` | `/developer`, `/api-docs`, `/workbench?section=modules&module=api-portal` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Colaboração | `/collaboration` | `/real-time-workspace`, `/workbench?section=modules&module=collaboration` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Bot de WhatsApp | `/whatsapp-bot` | `/workbench?section=modules&module=whatsapp-bot` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| Portal do cliente | `/client-portal` | `/workbench?section=modules&module=client-portal` | menu Módulos da aba Sistema da Área de Trabalho (/workbench) |
| NOC 24/7 | `/command?tab=noc` | `/command?tab=noc-soc`, `/noc` | Menu: Início › NOC 24/7; aba NOC & SOC › NOC 24/7 da Central de Comando (/command) |
| Segurança (SOC) | `/command?tab=soc` | `/security-center`, `/whistleblower`, `/compliance?tab=security` | Menu: Início › Segurança (SOC); aba NOC & SOC › SOC Security da Central de Comando (/command) |
| Métricas de desempenho | `/command?tab=performance` | — | aba Executivo › Performance da Central de Comando (/command) |
| Monitor de desempenho | `/performance-monitor` | `/command?tab=modules&module=performance-monitor` | menu Módulos da aba Executivo › Performance da Central de Comando (/command) |
| Painel de segurança | `/security-dashboard` | `/command?tab=modules&module=security-dashboard` | menu Módulos da aba NOC & SOC › SOC Security da Central de Comando (/command) |
| Auditoria de segurança | `/auditoria-seguranca` | `/backup-audit`, `/compliance?tab=modules&module=security-audit` | menu Módulos da aba Regulamentos & Segurança › Security do Hub de Compliance (/compliance) |
| Scanner de segurança | `/security-scanner` | `/compliance?tab=modules&module=security-scanner` | menu Módulos da aba Regulamentos & Segurança › Security do Hub de Compliance (/compliance) |
| Infraestrutura | `/infrastructure` | `/scalability`, `/command?tab=modules&module=infrastructure` | menu Módulos da aba Operações da Central de Comando (/command) |
| Saúde do sistema | `/health-monitor` | — | só por URL |
| Suporte e SLA | `/support-portal` | `/support`, `/sla`, `/command?tab=modules&module=support-portal` | menu Módulos da aba Executivo da Central de Comando (/command) |
| Assinatura | `/subscription` | `/command?tab=modules&module=subscription` | menu Módulos da aba Executivo da Central de Comando (/command) |
| Roadmap estratégico | `/roadmap` | `/business-roadmap`, `/command?tab=modules&module=business-roadmap` | menu Módulos da aba Visão Geral da Central de Comando (/command) |
| Feedback e uso | `/analytics-feedback` | `/feedback` | só por URL |
| Painel administrativo (admin) | `/admin` | `/saas-manager` | Menu: Administração › Painel administrativo; Menu: Administração › Gestão de clientes (SaaS) |
| Visão geral do admin (admin) | `/admin/dashboard` | — | só por URL |
| BI administrativo (admin) | `/admin/bi` | — | só por URL |
| Perfis e permissões (admin) | `/admin/roles` | — | Menu: Administração › Perfis e permissões |
| Acesso aos módulos (admin) | `/admin/modules` | — | Menu: Administração › Acesso aos módulos |
| Logs de relatórios (admin) | `/admin/reports/logs` | — | só por URL |
| Análise de restaurações (admin) | `/admin/reports/restore-analytics` | — | só por URL |
| Comentários e colaboração (admin) | `/admin/collaboration` | — | só por URL |
| Teste de APIs (admin) | `/admin/api-tester` | — | só por URL |

## Funcionalidades acessíveis só por URL

Não aparecem no menu lateral nem em abas/menus Módulos dos hubs. Precisam de um lugar na nova navegação (ou no catálogo "Todos os módulos").

| Funcionalidade | Área | Endereço |
|---|---|---|
| BI executivo | Início | `/advanced/executive-dashboard` |
| Primeiros passos | Início | `/onboarding` |
| Tour guiado | Início | `/onboarding-tour` |
| Assistente de configuração | Início | `/welcome` |
| Instalar aplicativo | Início | `/install` |
| Velocidade e trim | Frota e Operações | `/advanced/bunker-optimization` |
| Planejamento de carga IA | Frota e Operações | `/advanced/cargo-planning` |
| Controle de vistorias | Manutenção | `/class-surveys` |
| Índice de bem-estar IA | Tripulação | `/advanced/crew-wellness-ai` |
| Treinamento em realidade virtual | Tripulação | `/advanced/vr-training` |
| Painel ISM Code | Compliance | `/ism-code` |
| Prontidão PSC | Compliance | `/advanced/psc-readiness` |
| Relatório SGSO | Compliance | `/sgso/report` |
| Investigação de incidentes | Compliance | `/advanced/incident-investigation` |
| Repositório de compliance | Documentos | `/diagnostic-documents` |
| Segurança da conta | Administração | `/settings/security` |
| Pools ativos | Administração | `/pool-distribution-hub` |
| Saúde do sistema | Administração | `/health-monitor` |
| Feedback e uso | Administração | `/analytics-feedback` |
| Visão geral do admin (admin) | Administração | `/admin/dashboard` |
| BI administrativo (admin) | Administração | `/admin/bi` |
| Documentos (admin) (admin) | Documentos | `/admin/documents` |
| Editor de documentos IA (admin) | Documentos | `/admin/documents/ai` |
| Modelos com IA (admin) | Documentos | `/admin/documents/ai/templates` |
| Gestão de modelos (admin) | Documentos | `/admin/templates` |
| Painel de checklists (admin) | Documentos | `/admin/checklists/dashboard` |
| Gestão do SGSO (admin) | Compliance | `/admin/sgso` |
| Assistente administrativo (admin) | Inteligência | `/admin/assistant` |
| Histórico do assistente (admin) | Inteligência | `/admin/assistant/logs` |
| Assistente de relatórios (admin) | Documentos | `/admin/reports/assistant` |
| Logs de relatórios (admin) | Administração | `/admin/reports/logs` |
| Análise de restaurações (admin) | Administração | `/admin/reports/restore-analytics` |
| Comentários e colaboração (admin) | Administração | `/admin/collaboration` |
| Teste de APIs (admin) | Administração | `/admin/api-tester` |

## Redirecionamentos

153 rotas apenas redirecionam (`<Navigate replace>`). Agrupadas por destino:

| Destino | Endereços antigos |
|---|---|
| `/command` | `/`, `/central-comando`, `/central-comando/visao-geral`, `/central-comando/*`, `/system/interactivity`, `/system/qa-scoreboard`, `/qa-dashboard`, `/comms-alerts`, `/dashboard`, `/executive-dashboard`, `/system-overview`, `/intelligent-alerts`, `/executive-bi`, `/executive`, `/notification-center`, `/price-alerts`, `/alerts-command`, `/notifications-center`, `/communication`, `/communication-command`, `/notifications`, `/alerts`, `/soc`, `/iot-dashboard`, `/iot`, `/production-deploy`, `/emergency-mode`, `/maritime-connectivity`, `/monitoring`, `/testing`, `/qa/preview` |
| `/compliance` | `/compliance-unified`, `/compliance-center`, `/compliance-center/*`, `/gmud`, `/gmud-workflow`, `/responsibility-matrix`, `/safety-human-factors`, `/compliance-one`, `/compliance-hub`, `/regulations`, `/risk-matrix`, `/evidences`, `/due-diligence`, `/safety-guardian`, `/intelligence/accidents` |
| `/workbench` | `/people-hub`, `/document-center`, `/finance-hub`, `/finance-command`, `/finance-command-center`, `/approvals`, `/tasks`, `/task-management`, `/mlc-scheduling`, `/crew-scheduling`, `/travel-command`, `/procurement-command` |
| `/maritime-command` | `/ocean-sonar`, `/underwater-drone`, `/auto-sub`, `/sonar-ai`, `/deep-risk-ai`, `/simulador`, `/maritime-certifications`, `/sistema-maritimo`, `/maritime`, `/subsea-operations` |
| `/ops` | `/operations-command-hub`, `/operations`, `/operations/*`, `/route-optimizer`, `/vessel-contracts`, `/cargo-management`, `/port-call`, `/vessel-cts`, `/vessel-history`, `/logistics-command` |
| `/ai?tab=chat-voice` | `/voice-assistant`, `/voice-assistant-ai`, `/assistente-voz`, `/assistant/voice`, `/voice-transcriber` |
| `/fleet-command` | `/fleet-dashboard`, `/fleet-management`, `/vessels`, `/fleet`, `/fleet-pulse` |
| `/landing` | `/blog`, `/contact`, `/terms`, `/privacy`, `/privacy-policy` |
| `/maintenance` | `/maintenance-hub`, `/manutencao`, `/maintenance/planner`, `/maintenance-planner`, `/drydock-management` |
| `/integrations` | `/integracoes`, `/settings/integrations`, `/integrations-center`, `/admin/integrations` |
| `/ai` | `/central-comando/ia`, `/ai-control-tower`, `/autonomous-command` |
| `/operational-calendar` | `/calendar`, `/schedule`, `/schedules` |
| `/tracking` | `/tracking-telemetry`, `/fleet-tracking`, `/tracking/alerts` |
| `/advanced/psc-readiness` | `/pre-psc`, `/psc-readiness` |
| `/compliance?standard=ism` | `/safety-imca`, `/imca-audit` |
| `/compliance?standard=peotram` | `/peotram`, `/peotram-ai` |
| `/crew-management` | `/crew`, `/crew/rotations` |
| `/documents` | `/nautilus-documents`, `/advanced-search` |
| `/hr-dashboard` | `/human-resources`, `/hr` |
| `/settings` | `/settings/sessions`, `/profile` |
| `/voyage-command` | `/voyage-planner`, `/voyage-simulator` |
| `/weather-maritime` | `/forecast-console`, `/weather-command` |
| `/admin/checklists` | `/checklists` |
| `/ai?tab=predictive` | `/ai-predictive` |
| `/charter-party` | `/charter-party-legacy` |
| `/command?tab=alerts` | `/central-comando/alertas` |
| `/command?tab=ceo` | `/ceo-dashboard` |
| `/command?tab=executive` | `/central-comando/executivo` |
| `/command?tab=monitoring` | `/system-hub` |
| `/command?tab=operations` | `/central-comando/operacoes` |
| `/compliance?standard=isps` | `/isps-security` |
| `/compliance?standard=solas` | `/drill-simulator` |
| `/crew-wellness` | `/crew-wellbeing` |
| `/dp-intelligence` | `/mentor-dp` |
| `/fuel-management` | `/fuel-manager` |
| `/medical-infirmary` | `/digital-infirmary` |
| `/mission-command` | `/missions` |
| `/nauti-command` | `/nautilus-command` |
| `/nautilus-academy` | `/training` |
| `/noc` | `/noc-monitoring` |
| `/reports-command` | `/admin/reports` |
| `/revolutionary-features` | `/intelligence` |
| `/roadmap` | `/help` |
| `/sgso/report` | `/sgso-report` |
| `/tracking?tab=satcom` | `/satellite-optimizer` |
| `/workbench?section=approvals` | `/approval-workflow` |

## Rotas internas/sem uso para cliente

Rotas que renderizam página mas não entram no catálogo.

| Endereço | Motivo |
|---|---|
| `/auth` | login |
| `/auth/callback` | retorno de autenticação |
| `/reset-password` | recuperação de senha |
| `/about` | landing page pública |
| `/landing` | landing page pública |
| `/pricing` | landing page pública |
| `/status` | landing page pública |
| `/home` | landing page pública |
| `/demo` | lançador de demonstração |
| `/pitch` | apresentação comercial (pitch deck) |
| `/modulos` | a própria página "Todos os módulos" (consome este catálogo) |
| `/command/*` | curinga do hub (renderiza o mesmo hub) |
| `/ops/*` | curinga do hub |
| `/maintenance/*` | curinga do hub |
| `/ai/*` | curinga do hub |
| `/tracking/*` | curinga do hub |
| `/compliance/*` | curinga do hub |
| `/workbench/*` | curinga do hub; /workbench/<seção> abre a seção |
| `/ai/agents/:agentId` | detalhe: chat com um agente (aberto a partir de Agentes de IA) |
| `/audit-agents/:agentId` | detalhe: um agente de auditoria (aberto a partir de Agentes de auditoria) |
| `/admin/documents/view/:id` | detalhe de documento (admin) |
| `/admin/documents/history/:id` | histórico de documento (admin) |
| `/admin/documents/editor/:id` | editor de documento (admin) |
| `/admin/documents/collaborate/:id` | edição colaborativa de documento (admin) |
| `/admin/templates/edit/:id` | edição de modelo (admin) |
| `/admin/sgso/history/:vesselId` | histórico SGSO por navio (admin) |
| `/consolidation-plan` | interno: plano de consolidação de módulos (admin) |
| `/module-consolidation` | interno: plano de consolidação de módulos (protegido por AdminRoute desde 2026-12-12) |
| `/dev-routes` | interno: lista de rotas para desenvolvedores (admin) |
| `*` | página 404 |

Observações:

- `/module-consolidation` renderizava o plano interno sem a proteção `AdminRoute`; corrigido — agora exige perfil admin, como `/consolidation-plan`.
- `/admin/checklists` (admin) renderiza a página de Operações marítimas, não um painel de checklists; o painel real é `/admin/checklists/dashboard`.
- `/crew-management` e `/nautilus-people` também renderizam Operações marítimas (não a gestão de tripulação da Área de Trabalho).
- `/flight-tracker`, `/opensky-flights`, `/noaa-weather` e `/earthquake-monitor` renderizam Meteorologia marítima.
- `/billing`, `/billing-portal` e `/planos` renderizam Configurações (a cobrança é uma aba dela).
- Sub-abas STS/Barging (Ops), Invoice Matching, Supplier Portal e Return Goods (Área de Trabalho) não têm deep link próprio na URL do hub; use as rotas próprias.
