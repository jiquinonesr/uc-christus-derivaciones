/*
 * Anonimización. Se ejecuta SIEMPRE antes de cualquier otro procesamiento.
 * Devuelve el texto con marcadores y solo CONTEOS: nunca conserva el valor original.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  const MARCAS = {
    rut: '[RUT_OCULTO]',
    telefono: '[TELEFONO_OCULTO]',
    correo: '[EMAIL_OCULTO]',
    nombre: '[NOMBRE_OCULTO]',
    otro: '[DATO_OCULTO]',
  };

  const L = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
  const MAY = 'A-ZÁÉÍÓÚÜÑ';

  // --- Correos (incluye "usuario (arroba) dominio punto cl") ---------------
  const RE_CORREO = new RegExp(`[${L}0-9._%+\\-]+\\s?@\\s?[${L}0-9\\-]+(?:\\s?\\.\\s?[${L}0-9\\-]+)*\\.[${L}]{2,}`, 'g');
  const RE_CORREO_OFUSCADO = new RegExp(
    `[${L}0-9._%+\\-]+\\s*[\\[(]?\\s*arroba\\s*[\\])]?\\s*[${L}0-9\\-]+(?:\\s*(?:\\.|[\\[(]?\\s*punto\\s*[\\])]?)\\s*[${L}0-9\\-]+)*\\s*(?:\\.|\\s[\\[(]?\\s*punto\\s*[\\])]?)\\s*[${L}]{2,4}`, 'gi');

  // --- RUT: no se valida el dígito verificador (los del desafío son inválidos) ---
  const RE_RUT = /(?<![\d.])\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s?[-–—‐]\s?[\dkK](?![\dA-Za-z])/g;
  const RE_RUT_CONTEXTO = /\b(R\.?U\.?[TN]\.?|c[ée]dula(?:\s+de\s+identidad)?|C\.?I\.?)(\s*(?:n[°ºo.]*|es|:|#)?\s*:?\s*)(\d[\d.\s]{5,11}\d?(?:\s?[-–—‐]?\s?[\dkK])?)(?![\dA-Za-z])/gi;

  // --- Teléfonos ------------------------------------------------------------
  const SEP = '[\\s.\\-]?';
  const RE_TEL_INTL = new RegExp(`(?:\\(?\\+|\\b00)${SEP}56\\)?(?:${SEP}\\(?\\d\\)?){8,9}(?!\\d)`, 'g');
  const RE_TEL_CONTEXTO = /\b(tel[ée]fonos?|tel\.?|fonos?|celular(?:es)?|cel\.?|m[óo]vil|whats?app|wsp|contacto(?:\s+del\s+paciente)?|llamar(?:\s+al?)?|n[úu]mero)(\s*(?:fijo|de\s+contacto|del\s+paciente|es|al)?\s*[:#]?\s*)(\(?\+?\d[\d\s().\-]{5,16}\d)/gi;
  // Móvil (9 XXXX XXXX) y fijo (2 2XXX XXXX / 32 2XX XXXX) sin palabra de contexto.
  const RE_TEL_MOVIL = /(?<![\d/.,-])(?:56[\s.\-]?)?9[\s.\-]?\d{4}[\s.\-]?\d{4}(?![\d/])/g;
  const RE_TEL_FIJO = /(?<![\d/.,-])\(?0?[2-7]\d?\)?[\s.\-]?\d{3,4}[\s.\-]?\d{3,4}(?![\d/-])/g; // se exige un total de 9 dígitos

  // --- Nombres --------------------------------------------------------------
  // Diccionario corto de nombres y apellidos frecuentes en Chile. Es una ayuda,
  // no una garantía: la limitación está documentada en el README.
  const NOMBRES = ('agustin agustina alejandra alejandro alfredo alicia alonso amanda ana andrea andres angelica antonia antonio ' +
    'barbara beatriz benjamin bernardita camila carla carlos carmen carolina catalina cecilia claudia claudio constanza cristian cristina cristobal ' +
    'daniel daniela david diego domingo eduardo elena elias elizabeth emilia emilio enrique esteban eugenia felipe fernanda fernando florencia francisca francisco ' +
    'gabriel gabriela gaspar gloria gonzalo graciela guillermo gustavo hector hernan hugo ignacia ignacio ines isabel isidora ivan jaime javier javiera joaquin jorge jose josefa josefina juan juana julia julio ' +
    'karen karina laura leonardo leonor lorena lorenzo lucas lucia luis luisa magdalena manuel marcela marcelo marcos margarita maria mariana mario marta martin martina mateo matias mauricio maximiliano miguel monica ' +
    'nicolas nicole olga oscar pablo pamela paola patricia patricio paula paulina pedro pilar rafael ramon raquel raul rene ricardo roberto rocio rodrigo rosa ruben ' +
    'samuel sandra santiago sara sebastian sergio silvia sofia susana tamara teresa tomas trinidad valentina valeria vanessa vicente victor victoria viviana ximena yasna').split(' ');
  const APELLIDOS = ('acevedo aguilera alarcon alvarado alvarez aravena araya arias bravo bustos caceres campos cardenas carrasco castillo castro cespedes contreras cortes diaz ' +
    'espinoza farias fernandez figueroa flores fuentes garcia garrido gomez gonzalez gutierrez guzman henriquez hernandez herrera jara jimenez lagos leiva lopez martinez maldonado medina mendez miranda molina morales moreno munoz ' +
    'navarro navarrete nunez olivares orellana ortega ortiz pacheco palma parra perez pena pizarro poblete quezada ramirez ramos reyes riquelme rios rivas rivera rodriguez rojas romero ruiz salazar saavedra saez salinas sanchez sandoval santana sepulveda silva soto tapia toledo toro torres troncoso ' +
    'valdes valdivia valenzuela vargas vasquez vega venegas vera vergara vidal villalobos yanez zamora zuniga quinones').split(' ');
  const SET_NOM = new Set(NOMBRES);
  const SET_APE = new Set(APELLIDOS);
  const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'von', 'da']);
  // Palabras que pueden ir en mayúscula tras "Paciente" sin ser un nombre.
  const NO_NOMBRE = new Set(('paciente derivacion control dolor sin con refiere presenta consulta solicita niega rut telefono correo contacto hipertension diabetes adulto adulta mayor ' +
    'femenina femenino masculino mujer hombre nino nina cesfam hospital clinica centro salud servicio urgencia urgencias consultorio atencion primaria posta red ' +
    'cardiologia traumatologia dermatologia gastroenterologia psiquiatria neurologia medicina interna desde hace actualmente hoy ayer antecedente antecedentes ' +
    'diabetico diabetica hipertenso hipertensa asmatico asmatica cronico cronica fumador fumadora embarazada portador portadora operado operada estable ' +
    'evaluar derivar urgente preferente regular revision humana uc christus chile santiago').split(' '));

  const sinTilde = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const PAL = `[${L}]+(?:[-'’][${L}]+)?`;
  const DISPARADOR = new RegExp(
    `\\b(pacientes?|pcte\\.?|pte\\.?|sr\\.?|sra\\.?|srta\\.?|señor|señora|señorita|don|doña|dr\\.?|dra\\.?|doctor|doctora|nombre(?:\\s+completo)?|se\\s+llama|llamad[oa]|usuari[oa]|madre|padre|hij[oa]|herman[oa]|espos[oa]|cuidador[a]?|tutor[a]?|acompañante|atentamente|atte\\.?|firma(?:do)?(?:\\s+por)?|identificad[oa]\\s+como)(\\s*[:,]?\\s+)((?:${PAL}\\s*){1,6})`, 'gi');

  function esMayuscula(p) { return new RegExp(`^[${MAY}]`).test(p); }

  // Longitud (en palabras) del nombre que comienza en palabras[0]; 0 si no hay nombre.
  function largoNombre(palabras, conDisparador) {
    let n = 0, fuertes = 0, caps = 0;
    for (let i = 0; i < palabras.length && i < 5; i++) {
      const p = palabras[i], s = sinTilde(p);
      const enDicc = SET_NOM.has(s) || SET_APE.has(s);
      if (PARTICULAS.has(s) && n > 0) {
        const sig = palabras[i + 1];
        const s2 = sig ? sinTilde(sig) : '';
        if (sig && !NO_NOMBRE.has(s2) && (SET_APE.has(s2) || (esMayuscula(sig) && esMayuscula(palabras[0])))) continue;
        if (sig && PARTICULAS.has(s2) && palabras[i + 2] && esMayuscula(palabras[i + 2])) continue;
        break;
      }
      if (NO_NOMBRE.has(s)) break;
      if (enDicc) { fuertes++; n = i + 1; if (esMayuscula(p)) caps++; continue; }
      if (esMayuscula(p) && p.length > 1) { caps++; n = i + 1; continue; }
      break;
    }
    if (!n) return 0;
    if (conDisparador) return (fuertes >= 1 || caps >= 2) ? n : 0;
    return (SET_NOM.has(sinTilde(palabras[0])) && n >= 2 && caps >= 2) ? n : 0;
  }

  function ocultarNombres(texto, conteos) {
    // 1) Con palabra disparadora ("Paciente …", "Sra. …", "nombre: …").
    texto = texto.replace(DISPARADOR, (m, disp, sep, resto) => {
      const piezas = resto.match(new RegExp(`${PAL}|[^${L}'’\\-]+|[-'’]`, 'g')) || [];
      const palabras = piezas.filter((x) => new RegExp(`^${PAL}$`).test(x));
      const n = largoNombre(palabras, true);
      if (!n) return m;
      conteos.nombre++;
      let vistas = 0, corte = 0;
      for (const z of piezas) {
        corte += z.length;
        if (new RegExp(`^${PAL}$`).test(z) && ++vistas === n) break;
      }
      return disp + sep + MARCAS.nombre + resto.slice(corte);
    });
    // 2) Sin disparador: nombre de pila conocido + otra palabra en mayúscula.
    const RE_SUELTO = new RegExp(`(?<![${L}_\\[])([${MAY}]${'[' + L + ']'}+(?:\\s+(?:de|del|la|los|las|y)?\\s*[${MAY}]${'[' + L + ']'}+){1,4})`, 'g');
    texto = texto.replace(RE_SUELTO, (m) => {
      const palabras = m.split(/\s+/);
      for (let i = 0; i < palabras.length - 1; i++) {
        if (!SET_NOM.has(sinTilde(palabras[i]))) continue;
        const n = largoNombre(palabras.slice(i), false);
        if (n) {
          conteos.nombre++;
          return [...palabras.slice(0, i), MARCAS.nombre, ...palabras.slice(i + n)].join(' ');
        }
      }
      return m;
    });
    return texto;
  }

  // --- Otros identificadores evidentes --------------------------------------
  const RE_DIRECCION = new RegExp(`\\b(?:avenida|av\\.|avda\\.?|calle|pasaje|psje\\.?|camino|villa|poblaci[óo]n)\\s+(?:[${L}0-9.'’]+\\s+){1,5}?(?:n[°ºo.]*\\s*)?#?\\d{1,5}(?:\\s*,?\\s*(?:depto\\.?|departamento|casa|block|of\\.?)\\s*\\w{1,5})?`, 'gi');
  const RE_FICHA = /\b((?:ficha(?:\s+cl[íi]nica)?|historia\s+cl[íi]nica|pasaporte|folio|episodio)\s*(?:n[°ºo.]*|nro\.?|n[úu]mero|#|:)+\s*:?\s*)([A-Z]{0,3}\d[\dA-Z\-]{2,14})/gi;
  const RE_NACIMIENTO = /\b((?:fecha\s+de\s+nacimiento|f\.?\s?nac\.?|nacid[oa]\s+el)\s*:?\s*)(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}\s+de\s+[a-z]+\s+(?:de\s+|del\s+)?\d{4})/gi;
  const RE_URL = /\b(?:https?:\/\/|www\.)\S+/gi;

  function anonimizar(entrada) {
    const conteos = { rut: 0, telefono: 0, correo: 0, nombre: 0, otro: 0 };
    let t = String(entrada == null ? '' : entrada).normalize('NFC').replace(/[​-‍﻿­]/g, '').replace(/ /g, ' ');
    const cuenta = (tipo) => () => { conteos[tipo]++; return MARCAS[tipo]; };
    const cuentaPref = (tipo, grupos) => (m, ...g) => { conteos[tipo]++; return g.slice(0, grupos).join('') + MARCAS[tipo]; };

    t = t.replace(RE_CORREO, cuenta('correo')).replace(RE_CORREO_OFUSCADO, cuenta('correo'));
    t = t.replace(RE_URL, cuenta('otro'));
    t = t.replace(RE_NACIMIENTO, cuentaPref('otro', 1)).replace(RE_FICHA, cuentaPref('otro', 1));
    t = t.replace(RE_RUT, cuenta('rut')).replace(RE_RUT_CONTEXTO, cuentaPref('rut', 2));
    t = t.replace(RE_TEL_INTL, cuenta('telefono'));
    t = t.replace(RE_TEL_CONTEXTO, (m, a, b, num) => {
      const d = num.replace(/\D/g, '').length;
      if (d < 7 || d > 12) return m;
      conteos.telefono++;
      return a + b + MARCAS.telefono;
    });
    t = t.replace(RE_TEL_MOVIL, cuenta('telefono')).replace(RE_TEL_FIJO, (m) => {
      if (m.replace(/\D/g, '').replace(/^0/, '').length !== 9) return m;
      conteos.telefono++;
      return (m[0] === ' ' ? ' ' : '') + MARCAS.telefono;
    });
    t = t.replace(RE_DIRECCION, cuenta('otro'));
    t = ocultarNombres(t, conteos);

    const total = Object.values(conteos).reduce((a, b) => a + b, 0);
    return { texto: t, conteos, total, anonimizado: total > 0 };
  }

  /** Auditoría: ¿quedan patrones de identificadores? (no devuelve los valores). */
  function contieneIdentificadores(texto) {
    const r = anonimizar(texto);
    return r.total > 0;
  }

  UCD.anonymizer = { anonimizar, contieneIdentificadores, MARCAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.anonymizer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
