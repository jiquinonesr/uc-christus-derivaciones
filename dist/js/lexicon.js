/*
 * Léxico clínico por CONCEPTOS. Cada concepto agrupa varias formas de decir lo mismo,
 * en vez de frases completas del corpus. No usa IDs, edad ni etiquetas.
 *
 * Fuente de los criterios de urgencia: guia_urgencia.md (ficticia, del desafío).
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  // Separador y palabra intermedia; la palabra intermedia no puede abrir otra idea.
  const S = '[\\s,()«»"\'-]+';
  const W = '(?!(?:sin|ni|no|nunca|pero|niega|aunque|excepto|salvo)\\b)[a-z0-9/%\\[\\]_]+';
  const cerca = (a, b, g = 3) => `\\b(?:${a})\\b(?:${S}${W}){0,${g}}?${S}(?:${b})\\b`;
  const ambos = (a, b, g = 3) => `(?:${cerca(a, b, g)}|${cerca(b, a, g)})`;

  const C = 'Cardiología', T = 'Traumatología', D = 'Dermatología', G = 'Gastroenterología', M = 'Salud mental', O = 'Otra';
  const DOLOR = 'dolor(?:es)?|opresion|molestias?|puntadas?|malestar|presion|ardor|duele[n]?|aprieta|oprime|apretado|peso';

  const conceptos = [
    // --- Cardiología -------------------------------------------------------
    { id: 'dolor_toracico', nombre: 'dolor torácico', esp: { [C]: 4 }, re: [cerca(DOLOR, 'pecho|torax|toracic[oa]s?|precordial|retroesternal|esternon', 3), '\\bpecho (?:apretado|oprimido)\\b', '\\b(?:precordalgia|angina)\\b'] },
    { id: 'opresivo', nombre: 'carácter opresivo', re: ['\\bopresiv[oa]s?\\b', '\\bopresion\\b', '\\b(?:aprieta|oprime|apretado|oprimido)\\b', '\\bpeso en el pecho\\b'] },
    { id: 'sudoracion', nombre: 'sudoración', re: ['\\bsudoracion\\b', '\\bsudor(?:es)?\\b', '\\bsudando\\b', '\\bdiaforesis\\b'] },
    { id: 'nauseas', nombre: 'náuseas', re: ['\\bnauseas?\\b'] },
    { id: 'disnea', nombre: 'falta de aire', esp: { [C]: 1 }, re: ['\\bdisnea\\b', '\\bfalta de aire\\b', '\\b(?:le )?falta el aire\\b', '\\bahogos?\\b', '\\bdificultad (?:para )?respira(?:r|toria)\\b', '\\bno puede respirar\\b'] },
    { id: 'irradia_brazo', nombre: 'irradiación a brazo o mandíbula', esp: { [C]: 1 }, re: [cerca('irradi[a-z]+|corre|pasa|baja', 'brazo(?: izquierdo)?|mandibula|cuello', 4)] },
    { id: 'en_reposo', nombre: 'en reposo', re: ['\\ben reposo\\b'] },
    { id: 'desmayo', nombre: 'desmayo', esp: { [C]: 2 }, re: ['\\bdesmay[a-z]+\\b', '\\bsincopes?\\b', '\\bperdi(?:da|o)(?: (?:de|el|la|del))* (?:conocimiento|conciencia)\\b', '\\bdesvanec[a-z]+\\b', '\\blipotimias?\\b'] },
    { id: 'palpitaciones', nombre: 'palpitaciones', esp: { [C]: 3 }, re: ['\\bpalpitacion(?:es)?\\b', '\\btaquicardia\\b', '\\bcorazon (?:muy )?acelerado\\b', cerca('latidos|corazon', 'rapidos?|acelerad[oa]s?|fuertes?|irregulares', 2)] },
    { id: 'ritmo_ecg', nombre: 'alteración del ritmo', esp: { [C]: 2 }, re: ['\\bextrasistoles?\\b', '\\barritmias?\\b', '\\bfibrilacion auricular\\b'] },
    { id: 'hipertension', nombre: 'hipertensión', esp: { [C]: 3 }, re: ['\\bhipertens[a-z]+\\b', '\\bpresion (?:arterial )?(?:alta|elevada)\\b'] },
    { id: 'hta_descontrol', nombre: 'hipertensión sin control', esp: { [C]: 2 }, pref: true, re: [cerca('hipertens[a-z]+|presion', 'no (?:se )?(?:baja|cede|controla|responde|esta controlada)|sin control|no controlada|(?:mal|poco) controlada|descontrolad[ao]|refractaria|resistente', 5), '\\b(?:1[6-9]\\d|2[0-4]\\d)\\/(?:9\\d|1[0-4]\\d)\\b'] },
    { id: 'soplo', nombre: 'soplo cardíaco', esp: { [C]: 4 }, re: ['\\bsoplo\\b'] },
    { id: 'infarto', nombre: 'infarto', esp: { [C]: 2 }, re: ['\\binfarto\\b'] },
    { id: 'corazon', nombre: 'tema cardíaco', esp: { [C]: 2 }, re: ['\\bcardi(?:aco|aca|opatia|ovascular)[a-z]*\\b', '\\bcorazon\\b', '\\b(?:electro|eco)cardiograma\\b', '\\bholter\\b'] },

    // --- Traumatología -----------------------------------------------------
    { id: 'fractura', nombre: 'fractura', esp: { [T]: 4 }, re: ['\\bfractur[a-z]+\\b', '\\bquebradura\\b', cerca('hueso|pierna|brazo|tibia', 'rot[oa]|quebrad[oa]', 2)] },
    { id: 'expuesta', nombre: 'exposición ósea', esp: { [T]: 4 }, re: [cerca('fractur[a-z]+|lesion|herida', 'expuest[ao]|abierta', 3), '\\bexposicion osea\\b', cerca('hueso', 'visible|expuesto|a la vista|fuera|asoma[a-z]*|sale', 4), cerca('se (?:le )?ve|asoma|visible|sale', 'hueso', 3)] },
    { id: 'lumbar', nombre: 'dolor lumbar', esp: { [T]: 4 }, re: ['\\blumba(?:r|res|go|lgia)\\b', '\\bciatic[ao]\\b', '\\bespalda(?: baja)?\\b', '\\bcolumna\\b', '\\bhernia (?:discal|lumbar)\\b'] },
    { id: 'articulacion', nombre: 'problema articular', esp: { [T]: 3 }, re: ['\\b(?:rodillas?|hombros?|tobillos?|codos?|talon(?:es)?|caderas?|munecas?|menisco[s]?|ligamentos?|articulacion(?:es)?|tendinitis|tendon(?:es)?|manguito rotador|gonalgia|artrosis|juanetes?)\\b'] },
    { id: 'trauma', nombre: 'traumatismo', esp: { [T]: 2 }, re: ['\\b(?:esguinces?|torsion|torcedura|luxacion|caidas?|golpe|traumatismo|kinesiolog[a-z]+|kinesioterapia|plantillas|yeso)\\b'] },
    { id: 'huesos', nombre: 'tema óseo', esp: { [T]: 1 }, re: ['\\b(?:huesos?|osea|oseo|tibia|femur|perone|humero|radio distal|pierna[s]?)\\b'] },
    { id: 'perdida_fuerza', nombre: 'pérdida de fuerza', esp: { [T]: 2 }, re: [cerca('perdida|perdi(?:o|endo)|disminucion|falta|menos|poca', 'fuerzas?', 3), '\\bsin fuerzas?\\b', cerca('debilidad', 'piernas?|brazos?|extremidades', 3), '\\bno puede (?:mover|levantar) (?:la|las|una|ambas)? ?piernas?\\b', '\\bpara(?:paresia|plejia|lisis)\\b', cerca('piernas?', 'no (?:le )?responden|se (?:le )?doblan|debiles', 3)] },
    { id: 'esfinteres', nombre: 'compromiso de esfínteres', esp: { [T]: 2 }, re: [cerca('dificultad|incapacidad|incapaz|no (?:logra|puede|consigue|alcanza|aguanta|controla)|problemas?|perdida|sin control|perdio|cuesta', 'orinar?|esfinter(?:es)?|heces|deposiciones|pipi|vejiga', 5), '\\bincontinencia\\b', '\\bse orina\\b', '\\bretencion (?:de orina|urinaria)\\b', '\\banestesia en silla de montar\\b'] },
    { id: 'irradia_pierna', nombre: 'irradiación a la pierna', esp: { [T]: 1 }, pref: true, re: [cerca('irradi[a-z]+|baja|corre', 'pierna|muslo|pie|gluteo', 4)] },

    // --- Dermatología ------------------------------------------------------
    { id: 'erupcion', nombre: 'erupción', esp: { [D]: 4 }, re: ['\\berupcion(?:es)?\\b', '\\brash\\b', '\\bexantema\\b', '\\bronchas?\\b', cerca('manchas|lesiones', 'rojas|en (?:la|toda la) piel|cutaneas', 2)] },
    { id: 'extensa', nombre: 'extensión generalizada', re: ['\\bextens[oa]s?\\b', '\\bgeneralizad[oa]s?\\b', '\\btodo el cuerpo\\b', '\\bdiseminad[oa]s?\\b', '\\bgran parte del cuerpo\\b'] },
    { id: 'ampollas', nombre: 'ampollas', esp: { [D]: 2 }, re: ['\\bampollas?\\b', '\\bampollar(?:es)?\\b', '\\bvesiculas cutaneas\\b'] },
    { id: 'mucosas', nombre: 'compromiso de mucosas', re: ['\\bmucosas?\\b', '\\bboca\\b', '\\blabios\\b', '\\bgenital(?:es)?\\b', '\\b(?:en|los) ojos\\b'] },
    { id: 'fiebre', nombre: 'fiebre', re: ['\\bfiebre\\b', '\\bfebril\\b', '\\btemperatura (?:alta|de 3[89])', '\\b(?:3[89]|40)(?:[.,]\\d)? ?(?:°|º|grados)'] },
    { id: 'lunar', nombre: 'lunar', esp: { [D]: 4 }, re: ['\\blunar(?:es)?\\b', '\\bnevo\\b', '\\bmancha (?:oscura|negra|cafe)\\b', '\\bmelanoma\\b'] },
    { id: 'lunar_cambia', nombre: 'lunar que cambia', esp: { [D]: 1 }, pref: true, re: [cerca('lunar(?:es)?|nevo|mancha', 'cambi[a-z]+|crec[a-z]+|sangr[a-z]+|asimetric[oa]|irregular(?:es)?|mas (?:grande|oscur[oa])|aument[a-z]+|agrand[a-z]+', 8), cerca('cambios?|crecimiento', 'lunar|nevo', 6)] },
    { id: 'piel_cronica', nombre: 'enfermedad de la piel', esp: { [D]: 4 }, re: ['\\b(?:psoriasis|dermatitis|eccema|eczema|acne|rosacea|verrugas?|hongos|urticaria|picazon|prurito)\\b'] },
    { id: 'piel', nombre: 'tema de piel', esp: { [D]: 2 }, re: ['\\b(?:piel|cutane[oa]s?)\\b'] },

    // --- Gastroenterología -------------------------------------------------
    { id: 'abdominal', nombre: 'dolor abdominal', esp: { [G]: 3 }, re: ['\\babdom(?:en|inal|inales)\\b', '\\bestomago\\b', '\\bguata\\b', '\\bepigastri(?:o|co|ca|algia)\\b'] },
    { id: 'vomitos', nombre: 'vómitos', esp: { [G]: 1 }, re: ['\\bvomit[a-z]*\\b'] },
    { id: 'sangrado_digestivo', nombre: 'sangrado digestivo', esp: { [G]: 5 }, re: [cerca('vomit[a-z]*|arcadas', 'sangre|sanguinolent[oa]s?|borra de cafe|cafe molido', 4), cerca('deposicion(?:es)?|heces|fecas|caca|defeca|orina y heces', 'negr[oa]s?|con sangre|sangre|alquitran[a-z]*|sanguinolentas|color alquitran', 4), '\\b(?:hematemesis|melena|hematoquecia|rectorragia)\\b', '\\b(?:hemorragia|sangrado|sangramiento) (?:digestiv[oa]|rectal|intestinal)\\b', cerca('sangre|sangrado', 'deposiciones|heces|fecas|al defecar|por el recto', 4)] },
    { id: 'hemoglobina_baja', nombre: 'hemoglobina baja', esp: { [G]: 1 }, re: [cerca('hemoglobina', 'baja|disminuida|descendida', 2), '\\banemia\\b'] },
    { id: 'disfagia', nombre: 'dificultad para tragar', esp: { [G]: 4 }, re: ['\\bdisfagia\\b', cerca('dificultad(?:es)?|cuesta|problemas?|dolor', 'tragar|deglutir|pasar (?:los |la )?(?:alimentos?|comida)', 5), cerca('se (?:le )?atora[n]?|se atraganta', 'comida|alimentos?|solidos|comer', 4)] },
    { id: 'baja_peso', nombre: 'baja de peso', esp: { [G]: 1 }, pref: true, re: [cerca('baj(?:a|o|ado|ando)|perdi(?:da|do|o)|perdiendo', 'peso|kilos?|kg', 4), '\\badelgaz[a-z]+\\b'] },
    { id: 'digestivo_cronico', nombre: 'tema digestivo', esp: { [G]: 3 }, re: ['\\b(?:reflujo|acidez|pirosis|colon|intestin[oa]l?e?s?|colonoscopia|endoscopia|gastritis|diarreas?|constipacion|estrenimiento|hemorroides|celiac[oa]|higado|hepatic[oa]|digestiv[oa]s?)\\b'] },

    // --- Salud mental ------------------------------------------------------
    { id: 'ideas_suicidas', nombre: 'ideas de hacerse daño', esp: { [M]: 5 }, re: [cerca('ideas?|ideacion|pensamientos?|ganas|deseos?|quiere|quisiera|piensa|pensado|planea|intento|intencion|amenaza|busca', 'quitarse la vida|suicid[a-z]*|morir(?:se)?|muerte|matarse|hacerse dano|autolesi[a-z]+|autoagresion|acabar con (?:su vida|todo)|terminar con (?:su vida|todo)|desaparecer', 5), '\\bsuicid[a-z]+\\b', '\\bno (?:quiere|desea) (?:seguir )?(?:vivir|viviendo)\\b', '\\bquitarse la vida\\b', '\\bautolesion(?:es)?\\b'] },
    { id: 'plan_suicida', nombre: 'plan definido', re: ['\\bplan (?:definido|concreto|elaborado|claro|estructurado|para|de)\\b', '\\b(?:con|tiene|hay) (?:un )?plan\\b', '\\bplane(?:a|o|ado|ando)\\b', '\\bplanific[a-z]+\\b', '\\bcarta de despedida\\b', cerca('junt[a-z]+|compr[a-z]+|acumul[a-z]+|guard[a-z]+|consigui[a-z]+', 'pastillas|medicamentos|remedios|arma|soga|cuerda|veneno', 4), '\\bya (?:sabe|decidio|eligio) (?:como|cuando|donde)\\b'] },
    { id: 'animo', nombre: 'ánimo bajo', esp: { [M]: 4 }, re: [cerca('animo', 'bajo|depresivo|decaido|triste', 2), '\\bdepres(?:ion|iv[oa]s?)\\b', '\\btristeza\\b', '\\bllanto\\b', '\\bdesanimo\\b', '\\banhedonia\\b', '\\bsin ganas de\\b'] },
    { id: 'ansiedad', nombre: 'ansiedad', esp: { [M]: 4 }, re: ['\\bangustia\\b', '\\bansi(?:edad|os[oa]s?)\\b', '\\bpanico\\b', '\\bcrisis nerviosas?\\b'] },
    { id: 'estres', nombre: 'estrés', esp: { [M]: 4 }, re: ['\\bestres\\b', '\\bagobio\\b', '\\bburnout\\b'] },
    { id: 'insomnio', nombre: 'problemas de sueño', esp: { [M]: 1 }, re: ['\\binsomnio\\b', cerca('poco|mal|falta de|problemas de|sin', 'sueno', 2), '\\b(?:duerme (?:poco|mal)|no duerme)\\b'] },
    { id: 'psiquiatrico', nombre: 'tema de salud mental', esp: { [M]: 3 }, re: ['\\b(?:bipolar(?:idad)?|esquizofrenia|psicosis|alucinaciones|trastorno (?:alimentario|de personalidad)|anorexia|bulimia|adiccion|salud mental|psicologic[oa]|emocional)\\b'] },

    // --- Otra (áreas fuera de la lista cerrada) ----------------------------
    { id: 'orl', nombre: 'oído, nariz o garganta', esp: { [O]: 4 }, re: ['\\b(?:oidos?|audicion|auditiv[oa]|hipoacusia|sordera|zumbidos?|tinnitus|vertigo|amigdalas|sinusitis|rinitis|ronquidos)\\b'] },
    { id: 'vision', nombre: 'visión', esp: { [O]: 4 }, re: ['\\b(?:miopia|astigmatismo|cataratas?|glaucoma|vista|vision|visual|lentes opticos|anteojos)\\b'] },
    { id: 'endocrino', nombre: 'tema endocrino o metabólico', esp: { [O]: 4 }, re: ['\\b(?:bocio|tiroides|tiroide[oa]|hipotiroidismo|hipertiroidismo|diabetes|diabetic[oa]|colesterol|trigliceridos|dislipidemia|glicemia|obesidad)\\b'] },
    { id: 'otras_areas', nombre: 'otra área médica', esp: { [O]: 4 }, re: ['\\b(?:alergi(?:a|as|ca|co)|asma|bronquitis|tos|epoc|prostata|prostatic[oa]|renal(?:es)?|rinon(?:es)?|menstrua(?:l|cion)|ginecologic[oa]|embarazo|cefaleas?|migranas?|jaquecas?|epilepsia|temblor|hormigueo|lupus|anemia)\\b', '\\bdolor(?:es)? de cabeza\\b'] },

    // --- Riesgos graves no detallados en la guía (=> revisión humana) ------
    { id: 'riesgo_vital', nombre: 'posible riesgo vital', grave: true, re: ['\\bconvulsion(?:es|o)?\\b', '\\binconsciente\\b', '\\bcompromiso de conciencia\\b', cerca('boca|cara|rostro', 'torcida|desviada|caida|chueca', 2), '\\b(?:dificultad para|no puede|cuesta) hablar\\b', '\\bhemorragia (?!digestiva)[a-z]+\\b', cerca('sangrado|sangra', 'abundante|profus[oa]|no (?:para|cede)|mucho', 3), '\\bperdida (?:subita|brusca) de (?:la )?vision\\b', '\\bsobredosis\\b', '\\bintoxicacion\\b', '\\banafila[a-z]+\\b', cerca('rigidez', 'nuca|cuello', 2)] },
    { id: 'sangrado', nombre: 'sangrado', re: ['\\bsangr(?:ado|amiento|a|ando)\\b', '\\bhemorragia\\b', '\\bcon sangre\\b'] },
  ];

  // --- Rasgos que modifican la urgencia --------------------------------------
  const rasgos = [
    { id: 'persistente', nombre: 'persistente o sin respuesta a tratamiento', tipo: 'pref', re: ['\\bpersist[a-z]+\\b', '\\bno (?:se )?(?:ha )?(?:mejora(?:do)?|mejoro|cede|cedido|responde|respondido|calma|pasa)\\b', '\\bsin (?:mejoria|mejorar|respuesta|alivio|ceder)\\b', '\\brefractari[oa]\\b', '\\b(?:a pesar|pese) (?:del?|al?) (?:el |los |la |las |su )?(?:tratamiento|medicamentos|analgesi[a-z]+|kine[a-z]+|terapia|reposo)\\b'] },
    { id: 'progresion', nombre: 'progresión o cambio', tipo: 'pref', re: ['\\bprogresiv(?:o|a|os|as|amente)\\b', '\\bempeor[a-z]+\\b', '\\b(?:va |ha |han )?(?:en )?aument(?:o|a|ado|ando)\\b', '\\bcada vez (?:[a-z]+ ){0,2}(?:mas|peor|mayor|menos)\\b', '\\bcrec(?:io|e|iendo|ido|imiento)\\b', '\\bse (?:ha )?agrav[a-z]+\\b'] },
    { id: 'limita', nombre: 'limitación de la vida diaria', tipo: 'pref', re: ['\\blimita(?:n|cion|ndo|do|da)?\\b', '\\bimpide[n]?\\b', '\\binterfiere[n]?\\b', '\\binterrumpe[n]?\\b', '\\bbloqueos?\\b', '\\b(?:dificultad para|no puede|no logra|le cuesta|incapaz de) (?:trabajar|caminar|dormir|estudiar|levantar[a-z]*|subir|concentrarse|vestirse)\\b', cerca('afecta[n]?', 'trabajo|vida|sueno|manos|rutina|estudios', 4), '\\btemor a salir\\b', '\\bno (?:sale|quiere salir)\\b', '\\bfaltado? (?:al|a su) trabajo\\b', '\\blicencia medica\\b'] },
    { id: 'recurrente', nombre: 'episodios repetidos', tipo: 'pref', re: ['\\brecurrentes?\\b', '\\bfrecuentes?\\b', '\\brepetid[oa]s?\\b', '\\bcada (?:semana|dia|noche)\\b', '\\btod[oa]s l[oa]s (?:dias|noches|semanas)\\b', '\\bvarias veces (?:al|por|a la)\\b', '\\ba diario\\b', '\\b(?:dolor|crisis|molestias?) diari[oa]s?\\b'] },
    { id: 'hallazgo_nuevo', nombre: 'hallazgo nuevo', tipo: 'pref', re: [cerca('soplo|arritmia|nodulo|bulto|masa', 'nuev[oa]|reciente', 3)] },
    { id: 'intenso', nombre: 'intensidad alta o inicio súbito', tipo: 'intenso', re: ['\\bintens[oa]s?\\b', '\\bsever[oa]s?\\b', '\\binsoportable\\b', '\\bsubit[oa]\\b', '\\bsubitamente\\b', '\\bbrusc[oa]\\b', '\\bde golpe\\b', '\\bmuy fuerte\\b'] },

    { id: 'estable', nombre: 'condición estable', tipo: 'reg', re: ['\\bestables?\\b', '\\bcompensad[oa]s?\\b', '(?<!no )(?<!no esta )(?<!mal )(?<!poco )\\b(?:bien )?controlad[oa]s?\\b', '\\ben remision\\b', '\\bbuena (?:movilidad|evolucion|respuesta|tolerancia|adherencia)\\b', '\\bevolucion favorable\\b'] },
    { id: 'control', nombre: 'control programado', tipo: 'reg', re: ['\\bcontrol (?:de rutina|anual|semestral|posoperatorio|postoperatorio|preventivo|habitual|periodico|de (?:la )?vista)\\b', '\\brutina\\b', '\\bpreventiv[oa]\\b', '\\bchequeo\\b', '\\bseguimiento\\b'] },
    { id: 'tamizaje', nombre: 'tamizaje o certificado', tipo: 'reg', re: ['\\btamizaje\\b', '\\bscreening\\b', '\\bcertificado\\b', '\\bpesquisa\\b'] },
    { id: 'leve', nombre: 'molestia leve', tipo: 'reg', re: ['\\bleves?\\b', '\\bocasional(?:es|mente)?\\b', '(?<!no )(?<!sin )(?<!no ha )\\bmejora (?:con|en|de|al)\\b', '\\by mejora\\b', '\\bestacional\\b', '\\bestetic[oa]\\b', '\\bevaluar plantillas\\b'] },
    { id: 'asintomatico', nombre: 'sin síntomas', tipo: 'reg', re: ['\\basintomatic[oa]\\b', '\\bsin (?:otr[oa]s |nuev[oa]s )?(?:sintomas|molestias)\\b', '\\bsin dolor\\b'] },
  ];

  // --- Derivación explícita ("derivar a …") -----------------------------------
  const derivaciones = [
    { esp: C, re: 'cardiolog[a-z]+' }, { esp: T, re: 'traumatolog[a-z]+|ortopedia' }, { esp: D, re: 'dermatolog[a-z]+' },
    { esp: G, re: 'gastroenterolog[a-z]+|gastro' }, { esp: M, re: 'psiquiatr[a-z]+|psicolog[a-z]+|salud mental' },
    { esp: O, re: 'inmunolog[a-z]+|otorrino[a-z]*|endocrinolog[a-z]+|oftalmolog[a-z]+|medicina interna|neurolog[a-z]+|urolog[a-z]+|ginecolog[a-z]+|nefrolog[a-z]+|reumatolog[a-z]+|broncopulmonar|neumolog[a-z]+|hematolog[a-z]+|oncolog[a-z]+|nutricion[a-z]*|infectolog[a-z]+|odontolog[a-z]+|geriatr[a-z]+|fisiatr[a-z]+' },
  ].map((d) => ({ esp: d.esp, re: new RegExp(cerca('deriva(?:r|do|da|cion)?|interconsulta|evaluacion|evaluar|enviar|hora|pase|control', d.re, 4), 'g') }));

  const compilar = (lista) => lista.map((c) => ({ ...c, re: c.re.map((r) => new RegExp(r, 'g')) }));

  // Vocabulario para corregir errores ortográficos: términos del léxico.
  const vocabulario = ('dolor pecho toracico opresivo opresion sudoracion nauseas disnea irradiacion desmayo sincope palpitaciones taquicardia arritmia hipertension soplo infarto corazon cardiaco ' +
    'electrocardiograma ecocardiograma fractura expuesta lumbar lumbago columna espalda rodilla hombro tobillo codo talon cadera menisco esguince torsion kinesiologia fuerza piernas orina esfinteres incontinencia ' +
    'erupcion extensa ampollas mucosas fiebre lunar psoriasis dermatitis eccema verruga verrugas acne picazon abdominal abdomen estomago vomitos sangre sangrado digestivo deposiciones negras melena hematemesis hemoglobina ' +
    'tragar disfagia reflujo colon colonoscopia endoscopia gastritis diarrea suicida suicidio quitarse autolesiones depresion depresivo tristeza angustia ansiedad panico estres insomnio ' +
    'oido audicion zumbido rinitis miopia vision bocio tiroides diabetes colesterol migrana cefalea convulsion convulsiones inconsciente hemorragia ' +
    'persistente progresiva progresivo empeora empeorando recurrente frecuentes intenso intensa subito estable controlada controlado rutina tamizaje certificado ocasional sintomas antecedente tratamiento').split(' ');

  UCD.lexicon = {
    ESPECIALIDADES: [C, T, D, G, M, O],
    URGENCIAS: ['Urgente', 'Preferente', 'Regular', 'Revisión humana'],
    REVISION: 'Revisión humana',
    conceptos: compilar(conceptos), rasgos: compilar(rasgos), derivaciones, vocabulario,
  };
  UCD.preprocessing.definirVocabulario(vocabulario);
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.lexicon;
})(typeof globalThis !== 'undefined' ? globalThis : this);
