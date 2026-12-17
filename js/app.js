/* =========================================================
   ARRANKAR - FLUJO PRINCIPAL
   Prototipo de solicitud de crédito
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

  /* =======================================================
     ELEMENTOS DEL DOM
  ======================================================= */

  const screen = document.getElementById("screen");

  const financialModalStyles = document.createElement("style");
  financialModalStyles.textContent = `
    .financial-modal{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:24px}
    .financial-modal.is-open{display:flex}
    .financial-modal__backdrop{position:absolute;inset:0;background:rgba(11,35,66,.58);backdrop-filter:blur(3px)}
    .financial-modal__dialog{position:relative;width:min(100%,560px);box-sizing:border-box;padding:38px 34px 32px;border-radius:22px;background:#fff;box-shadow:0 24px 70px rgba(13,42,77,.28);text-align:center;animation:financialModalIn .22s ease-out}
    .financial-modal__close{position:absolute;top:12px;right:16px;width:38px;height:38px;border:0;background:transparent;color:#6c7d92;font-size:30px;line-height:1;cursor:pointer}
    .financial-modal__icon{display:flex;align-items:center;justify-content:center;width:58px;height:58px;margin:0 auto 20px;border-radius:50%;background:#eaf2fb;color:#173f73;font-size:30px;font-weight:800}
    .financial-modal__dialog h2{margin:0 0 14px;color:#173f73;font-size:clamp(24px,4vw,31px);line-height:1.15}
    .financial-modal__message{max-width:470px;margin:0 auto;color:#506277;font-size:17px;line-height:1.6}
    .financial-modal__actions{display:flex;flex-direction:column;gap:10px;margin-top:28px}
    .financial-modal__actions button{width:100%;min-height:50px;border-radius:10px;padding:12px 18px;font:inherit;font-weight:700;cursor:pointer}
    .financial-modal__primary{border:1px solid #173f73;background:#173f73;color:#fff}
    .financial-modal__secondary{border:1px solid #b7c7df;background:#fff;color:#173f73}
    @keyframes financialModalIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
    @media(max-width:600px){.financial-modal{padding:16px}.financial-modal__dialog{padding:32px 22px 24px}.financial-modal__message{font-size:16px}}
  `;
  document.head.appendChild(financialModalStyles);
  const nextBtn = document.getElementById("nextBtn");
  const backBtn = document.getElementById("backBtn");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  const progressSteps = document.querySelectorAll(".step");


  /* =======================================================
     ESTADO PRINCIPAL
  ======================================================= */

  let flow = "welcome";

  let simulationStep = 0;

  let qualificationStep = 0;


  /* =======================================================
     SIMULACIÓN
  ======================================================= */

  let simulation = {
    vehicleType: "",
    vehicleCondition: "",
    vehicleYear: "",
    vehicleValue: 0,
    downPayment: 0,
    term: 0,
    financedAmount: 0,
    monthlyPayment: 0
  };


  /* =======================================================
     PRECALIFICACIÓN
  ======================================================= */

  let answers = {};

  // Datos completos que alimentan la plantilla de solicitante A/B.
  // Los campos opcionales pueden permanecer vacíos.
  let applicantData = {
    nombreCompleto: "",
    tipoDocumento: "",
    numeroDocumento: "",
    fechaExpedicion: "",
    genero: "",
    fechaNacimiento: "",
    lugarNacimiento: "",
    nacionalidad: "",
    estadoCivil: "",
    celular: "",
    correo: "",
    direccion: "",
    tipoVivienda: "",
    ciudad: "",
    departamento: "",
    personasCargo: "",
    nivelEstudios: "",
    ocupacion: "",
    tipoContrato: "",
    empresa: "",
    nitEmpresa: "",
    actividadEmpresa: "",
    ciudadEmpresa: "",
    telefonoEmpresa: "",
    cargo: "",
    tiempoActividad: "",
    salario: "",
    otrosIngresos: "",
    descripcionOtrosIngresos: "",
    gastosFinancieros: "",
    gastosPersonales: "",
    totalActivos: "",
    totalPasivos: "",
    declaraRenta: "",
    operacionesMonedaExtranjera: "",
    poseeBienRaiz: "",
    tipoBienRaiz: "",
    ciudadBien: "",
    valorBien: "",
    poseeVehiculo: "",
    tipoServicio: "",
    tipoVehiculoActual: "",
    placa: "",
    modelo: "",
    valorComercial: "",
    referenciaPersonal: "",
    telefonoReferenciaPersonal: "",
    referenciaComercial: "",
    nitReferenciaComercial: "",
    telefonoReferenciaComercial: ""
  };

  let participantEmail = "";
  let emailVerifiedFor = "";
  let emailOtpBusy = false;

  let qualificationResult = null;

  // Indica que el usuario eligió continuar sumando ingresos con un familiar.
  // Se envía a la Edge Function para convertir este caso en YELLOW.
  let familyIncomeFlowRequested = false;

  let privacyAccepted = false;
  let privacyAcceptedAt = "";
  const PRIVACY_POLICY_VERSION = "v1.0";


  /* =======================================================
     CODEUDOR
  ======================================================= */

  /*
    Este objeto mantiene temporalmente la información
    del codeudor mientras se completa el flujo.

    Posteriormente esta información será enviada
    a Supabase mediante una Edge Function.
  */

  let codeudor = {
    name: "",
    documentType: "",
    documentNumber: "",
    phone: "",
    email: "",
    employment: "",
    relationship: "",
    sameHousehold: false
  };


  /* =======================================================
     IDENTIFICACIÓN
  ======================================================= */

  let participantId = "";

  let sessionId = "";


  function generateId(prefix) {

    return (
      prefix +
      "_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).substring(2, 8)
    );

  }


  function initializeSandboxSession() {

    participantId = generateId("P");

    sessionId = generateId("S");

  }



  initializeSandboxSession();

  /* =======================================================
     BORRADOR AUTOMÁTICO DEL FORMULARIO
     Se conserva en este navegador durante 24 horas.
     Nunca se guarda el código OTP.
  ======================================================= */

  const DRAFT_STORAGE_KEY = "arrankar_credit_application_draft_v1";
  const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

  function captureVisibleDraftState() {
    if (flow === "welcome") {
      const emailInput = document.getElementById("participantEmail");
      if (emailInput?.value.trim()) {
        participantEmail = emailInput.value.trim();
        applicantData.correo = participantEmail;
      }
    }

    if (flow === "simulation") {
      const yearInput = document.getElementById("vehicleYear");
      if (yearInput) simulation.vehicleYear = yearInput.value;
    }

    if (flow === "qualification") {
      const question = QUESTIONS[qualificationStep];
      const input = document.getElementById("qualificationInput");
      if (question && input && input.dataset.questionId === question.id) {
        if (question.id === "activity_months") {
          const selected = ACTIVITY_OPTIONS.find(option => option.value === input.value);
          if (selected) {
            answers.activity_months_range = selected.value;
            answers.activity_months_label = selected.label;
            answers.activity_months = selected.months;
          }
        } else if (question.type === "currency") {
          answers[question.id] = parseCOP(input.value);
        } else if (question.type !== "choice") {
          answers[question.id] = input.value.trim();
        }
      }
    }

    if (flow === "applicant-data") captureApplicantData();

    if (flow === "codeudor") {
      const read = id => document.getElementById(id)?.value ?? "";
      codeudor = {
        name: read("codeudorName").trim(),
        relationship: read("codeudorRelationship"),
        documentType: read("codeudorDocumentType"),
        documentNumber: read("codeudorDocumentNumber").trim(),
        phone: read("codeudorPhone").trim(),
        email: read("codeudorEmail").trim(),
        employment: read("codeudorEmployment"),
        sameHousehold: document.getElementById("codeudorSameHousehold")?.checked === true
      };
    }
  }

  function persistDraft() {
    if (!privacyAccepted) return;
    try {
      captureVisibleDraftState();
      const draft = {
        savedAt: Date.now(),
        flow,
        simulationStep,
        qualificationStep,
        simulation,
        answers,
        applicantData,
        participantEmail,
        participantId,
        sessionId,
        qualificationResult,
        familyIncomeFlowRequested,
        privacyAccepted,
        privacyAcceptedAt,
        codeudor
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch (error) {
      console.warn("No fue posible guardar el avance del formulario en este dispositivo:", error);
    }
  }

  function clearSavedDraft() {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (error) {
      console.warn("No fue posible eliminar el borrador local:", error);
    }
  }

  function restoreSavedDraft() {
    let draft;
    try {
      const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!rawDraft) return false;
      draft = JSON.parse(rawDraft);
    } catch (error) {
      clearSavedDraft();
      return false;
    }

    if (!draft || !draft.savedAt || Date.now() - draft.savedAt > DRAFT_MAX_AGE_MS) {
      clearSavedDraft();
      return false;
    }

    const resumableFlows = [
      "simulation", "simulation-result", "qualification",
      "applicant-data", "email-verification", "final-result", "codeudor"
    ];
    if (!resumableFlows.includes(draft.flow)) {
      clearSavedDraft();
      return false;
    }

    const resume = window.confirm(
      "Encontramos una solicitud que dejaste pendiente en este dispositivo. ¿Quieres continuar donde quedaste?\\n\\nPor seguridad, hazlo solo si estás usando tu propio celular o un dispositivo de confianza. El borrador se conserva durante 24 horas."
    );
    if (!resume) {
      clearSavedDraft();
      return false;
    }

    try {
      flow = draft.flow === "email-verification" ? "applicant-data" : draft.flow;
      simulationStep = Number(draft.simulationStep) || 0;
      qualificationStep = Number(draft.qualificationStep) || 0;
      simulation = { ...simulation, ...(draft.simulation || {}) };
      answers = draft.answers && typeof draft.answers === "object" ? draft.answers : {};
      applicantData = { ...applicantData, ...(draft.applicantData || {}) };
      participantEmail = draft.participantEmail || applicantData.correo || "";
      participantId = draft.participantId || participantId;
      sessionId = draft.sessionId || sessionId;
      qualificationResult = draft.qualificationResult || null;
      familyIncomeFlowRequested = draft.familyIncomeFlowRequested === true;
      privacyAccepted = draft.privacyAccepted === true;
      privacyAcceptedAt = draft.privacyAcceptedAt || "";
      codeudor = { ...codeudor, ...(draft.codeudor || {}) };
      emailVerifiedFor = "";
      emailOtpBusy = false;

      switch (flow) {
        case "simulation": renderSimulation(); break;
        case "simulation-result": renderSimulationResult(); break;
        case "qualification": renderQualification(); break;
        case "applicant-data": renderApplicantData(); break;
        case "final-result": renderFinalResult(); break;
        case "codeudor": renderCodeudor(); break;
        default:
          renderWelcome();
          return false;
      }
      window.scrollTo({ top: 0, behavior: "auto" });
      return true;
    } catch (error) {
      console.error("No fue posible recuperar el borrador:", error);
      clearSavedDraft();
      return false;
    }
  }



  /* =======================================================
     SANDBOX - GOOGLE SHEETS
  ======================================================= */


  /* =======================================================
     COLA SANDBOX
  ======================================================= */

  let sandboxQueue = Promise.resolve();


  /* =======================================================
     SUPABASE
  ======================================================= */

  const SUPABASE_URL =
    "https://abvexwzywrjjywhtzzik.supabase.co";


  /*
    Conserva aquí tu clave PUBLISHABLE actual.

    NO utilizar aquí:
    - secret key
    - service_role key
  */

  const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_FuodtXSpDR8DnJyC-Hs2rA_6HlqTLNf";


  const supabaseClient =
    window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );


  let supabaseQueue = Promise.resolve();


  /* =======================================================
     ENVÍO SANDBOX
  ======================================================= */

function sendSandboxData(data) {

  // El antiguo sandbox de Google Sheets
  // ya no se utiliza.
  return Promise.resolve();

}


  /* =======================================================
     ENVÍO SUPABASE
  ======================================================= */

  function sendSupabaseData(data) {

    supabaseQueue =
      supabaseQueue.then(async () => {

        let error = null;


        /* ---------------------------------------------------
           PARTICIPANTE
        --------------------------------------------------- */

        if (
          data.type === "participant"
        ) {

          const result =
            await supabaseClient
              .from("participantes")
              .insert([
                {

                  participant_id:
                    data.participant_id,

                  correo:
                    data.email,

                  fecha:
                    data.fecha,

                  vehiculo:
                    data.vehicle,

                  condicion:
                    data.condition,

anio_vehiculo:
      data.vehicleYear
        ? Number(data.vehicleYear)
        : null,

                  valor:
                    data.value,

                  cuota_inicial:
                    data.downPayment,

                  plazo:
                    data.term,

                  ingresos:
                    data.income,

                  historial:
                    data.history,

                  empleo:
                    data.empleo,

                  antiguedad_meses:
                    data.antiguedad_meses,

                  antiguedad_rango:
                    data.antiguedad_rango,

                  resultado:
                    data.result,

                  plantilla:
                    data.template,

                  zapsign_status:
                    "pendiente",

                    politica_privacidad_aceptada:
  data.politica_privacidad_aceptada,

politica_privacidad_fecha:
  data.politica_privacidad_fecha,

                  politica_privacidad_version:
  data.politica_privacidad_version,

                  datos_solicitud:
                    data.datos_solicitud || {}

                }
              ]);


          error = result.error;

        }


        /* ---------------------------------------------------
           EVENTO
        --------------------------------------------------- */

        if (
          data.type === "event"
        ) {

          const result =
            await supabaseClient
              .from("eventos")
              .insert([
                {

                  participant_id:
                    data.participant_id,

                  session_id:
                    data.session_id,

                  fecha:
                    data.fecha,

                  etapa:
                    data.etapa,

                  accion:
                    data.accion

                }
              ]);


          error = result.error;

        }


        if (error) {
          throw error;
        }

      })
      .catch(error => {

        console.warn(
          "No fue posible enviar datos a Supabase:",
          error
        );
        throw error;
      });


    return supabaseQueue;

  }


  /* =======================================================
     REGISTRAR EVENTOS
  ======================================================= */

  function logSandboxEvent(
    etapa,
    accion
  ) {

    const fecha =
      new Date().toISOString();


    sendSandboxData(
      {
        type: "event",

        participant_id:
          participantId,

        session_id:
          sessionId,

        fecha,

        etapa,

        accion
      }
    );


    sendSupabaseData(
      {
        type: "event",

        participant_id:
          participantId,

        session_id:
          sessionId,

        fecha,

        etapa,

        accion
      }
    );

  }


  /* =======================================================
     CONSTRUIR DATOS DEL PARTICIPANTE
  ======================================================= */

  function buildParticipantData() {

    return {

      type: "participant",

      participant_id:
        participantId,

      email:
        participantEmail,

      fecha:
        new Date().toISOString(),

      vehicle:
        simulation.vehicleType === "car"
          ? "Automóvil"
          : simulation.vehicleType === "motorcycle"
            ? "Moto"
            : simulation.vehicleType,

      condition:
        simulation.vehicleCondition === "new"
          ? "Nuevo"
          : simulation.vehicleCondition === "used"
            ? "Usado"
            : simulation.vehicleCondition,

      vehicleYear:
        simulation.vehicleYear,

      value:
        simulation.vehicleValue,

      downPayment:
        simulation.downPayment,

      term:
        simulation.term,

      income:
        answers.monthly_income || 0,

      history:
        ({
          current_arrears: "Reporte negativo activo",
          paid_report: "Reporte pagado / paz y salvo",
          none: "No tengo reportes negativos actualmente"
        }[answers.credit_history] || answers.credit_history || ""),

      result:
        qualificationResult?.status || "",

      template:
        qualificationResult?.template || "",

      empleo:
        ({
          employee: "Empleado",
          independent: "Independiente",
          pensioner: "Pensionado",
          rentier: "Rentista",
          farmer: "Agricultor",
          transporter: "Transportador",
          partner: "Socio",
          student_household: "Estudiante / hogar"
        }[answers.employment] || answers.employment || ""),

      antiguedad_meses:
        answers.activity_months || 0,

      antiguedad_rango:
        answers.activity_months_label || answers.activity_months_range || "",

        politica_privacidad_aceptada:
  privacyAccepted,

politica_privacidad_fecha:
  privacyAcceptedAt,

      politica_privacidad_version:
  PRIVACY_POLICY_VERSION,

      datos_solicitud:
        applicantData

    };

  }


  /* =======================================================
     GUARDAR PARTICIPANTE
  ======================================================= */

  async function saveSandboxParticipant() {

    const data =
      buildParticipantData();


    sendSandboxData(data);


    /*
      IMPORTANTE:

      Esperamos la cola de Supabase.

      Esto evita que la Edge Function intente
      buscar el participante antes de que el INSERT
      haya terminado.
    */

    await sendSupabaseData(data);

  }


  /* =======================================================
     CONFIGURACIÓN
  ======================================================= */

  const MONTHLY_RATE_NMV =
    0.018;


  const TERM_OPTIONS = [
    12,
    24,
    36,
    48,
    60,
    72,
    84
  ];


  /* =======================================================
     OPCIONES ANTIGÜEDAD
  ======================================================= */

  const ACTIVITY_OPTIONS = [

    {
      value: "under_1_year",
      label: "Menos de 1 año",
      months: 0
    },

    {
      value: "1_to_2_years",
      label: "Entre 1 y 2 años",
      months: 12
    },

    {
      value: "2_to_3_years",
      label: "Entre 2 y 3 años",
      months: 24
    },

    {
      value: "over_3_years",
      label: "Más de 3 años",
      months: 36
    }

  ];


  /* =======================================================
     REGLAS DE NEGOCIO
  ======================================================= */

  const BUSINESS_RULES = {

    simulation: {

      monthlyRate:
        MONTHLY_RATE_NMV,

      termOptions:
        TERM_OPTIONS,

      financing: {

        automobile: {

          new: {

            maxTermMonths:
              84,


          },

          used: {

            maxTermMonths:
              null,


          }

        },

        motorcycle: {

          new: {

            maxTermMonths:
              null,


          },

          used: {

            maxTermMonths:
              null,


          }

        }

      }

    },


    qualification: {

      red: {

        activeNegativeReport:
          true

      },


      yellow: {

        maxIncome:
          1500000,

        paidReport:
          true,

        minActivityMonths:
          6

      },


      templates: {

        green:
          "A",

        yellow:
          "B",

        red:
          null

      }

    }

  };

    /* =======================================================
     REGLAS DE SIMULACIÓN
  ======================================================= */

  function getAvailableTermOptions() {

    const vehicleType =
      simulation.vehicleType;

    const vehicleCondition =
      simulation.vehicleCondition;


    /*
      Si todavía no se ha seleccionado
      vehículo o condición, mostramos
      todos los plazos disponibles.
    */

    if (
      !vehicleType ||
      !vehicleCondition
    ) {

      return [
        ...TERM_OPTIONS
      ];

    }


    const financingRules =
      BUSINESS_RULES
        .simulation
        .financing;


    const vehicleRules =
      financingRules[
        vehicleType
      ];


    /*
      Si el tipo de vehículo todavía
      no tiene una regla específica,
      no bloqueamos el prototipo.
    */

    if (!vehicleRules) {

      return [
        ...TERM_OPTIONS
      ];

    }


    const conditionRules =
      vehicleRules[
        vehicleCondition
      ];


    if (!conditionRules) {

      return [
        ...TERM_OPTIONS
      ];

    }


    /*
      Si maxTermMonths es null,
      significa que todavía no tenemos
      una restricción definida para ese
      vehículo/condición.
    */

    if (
      conditionRules.maxTermMonths === null
    ) {

      return [
        ...TERM_OPTIONS
      ];

    }


    return TERM_OPTIONS.filter(
      term =>
        term <=
        conditionRules.maxTermMonths
    );

  }


  function getMinimumDownPaymentPercent() {

    if (
      simulation.vehicleCondition !== "used"
    ) {

      return 0;

    }

    const year =
      Number(simulation.vehicleYear);

    if (!Number.isInteger(year)) {
      return 0;
    }

    if (year >= 2021) {
      return 0;
    }

    if (year >= 2019) {
      return 10;
    }

    if (year >= 2017) {
      return 20;
    }

    if (year === 2016) {
      return 30;
    }

    // Para 2015 o anteriores no se ha definido
    // una regla de cuota inicial. No inventamos
    // porcentaje ni rechazo.
    return 0;

  }


  function getMinimumDownPayment() {

    const percentage =
      getMinimumDownPaymentPercent();

    return Math.ceil(
      simulation.vehicleValue *
      (percentage / 100)
    );

  }


  /* =======================================================
     UTILIDADES
  ======================================================= */

  function formatCOP(value) {

    const number =
      Number(value) || 0;


    return new Intl.NumberFormat(
      "es-CO",
      {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
      }
    ).format(number);

  }


  function parseCOP(value) {

    if (
      typeof value === "number"
    ) {

      return value;

    }


    return Number(
      String(value)
        .replace(/\D/g, "")
    ) || 0;

  }


  function formatInputCurrency(
    input
  ) {

    const value =
      parseCOP(input.value);


    if (!value) {

      input.value = "";

      return;

    }


    input.value =
      new Intl.NumberFormat(
        "es-CO",
        {
          maximumFractionDigits: 0
        }
      ).format(value);

  }


  function getInputValue(id) {

    const input =
      document.getElementById(id);


    if (!input) {
      return "";
    }


    return input.value;

  }


  function setInfoVisibility(
    show
  ) {

    const infoSection =
      document.querySelector(
        ".info-section"
      );


    if (!infoSection) {
      return;
    }


    infoSection.hidden =
      !show;

  }


  /* =======================================================
     PROGRESO
  ======================================================= */

  function updateProgress(
    stage,
    completedUntil = -1
  ) {

    progressSteps.forEach(
      (step, index) => {

        step.classList.remove(
          "active",
          "completed"
        );


        if (
          index < stage
        ) {

          step.classList.add(
            "completed"
          );

        }


        if (
          index === stage
        ) {

          step.classList.add(
            "active"
          );

        }


        if (
          completedUntil >= 0 &&
          index <= completedUntil
        ) {

          step.classList.remove(
            "active"
          );

          step.classList.add(
            "completed"
          );

        }

      }
    );


    let percentage =
      (stage / 5) * 100;


    if (
      stage === 5
    ) {

      percentage = 100;

    }


    progressFill.style.width =
      `${percentage}%`;


    const labels = [

      "Inicio",

      "Vehículo",

      "Financiación",

      "Perfil",

      "Precalificación",

      "Resultado"

    ];


    progressText.textContent =
      labels[stage] ||
      "Inicio";

  }

  const SUPABASE_FUNCTION_URL = "https://abvexwzywrjjywhtzzik.functions.supabase.co/procesar-solicitud";
  const EMAIL_OTP_SEND_URL = `${SUPABASE_URL}/functions/v1/enviar-codigo-correo`;
  const EMAIL_OTP_VERIFY_URL = `${SUPABASE_URL}/functions/v1/verificar-codigo-correo`;

  async function callEmailOtpFunction(url, payload) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(result.error || "No fue posible completar la verificación.");
      error.status = response.status;
      error.code = result.code;
      throw error;
    }
    return result;
  }

  async function sendApplicantEmailCode() {
    const email = String(applicantData.correo || "").trim().toLowerCase();
    if (!email) {
      showValidation("Ingresa un correo electrónico válido.");
      return false;
    }

    emailOtpBusy = true;
    try {
      const result = await callEmailOtpFunction(EMAIL_OTP_SEND_URL, {
        participant_id: participantId,
        email
      });

      if (result.verified) {
        emailVerifiedFor = email;
        await finishQualification();
        return true;
      }

      renderEmailVerification(email);
      return true;
    } catch (error) {
      console.error("Error enviando código de verificación:", error);
      alert(error.message || "No fue posible enviar el código. Intenta nuevamente.");
      return false;
    } finally {
      emailOtpBusy = false;
    }
  }

  function renderEmailVerification(email) {
    flow = "email-verification";
    setInfoVisibility(false);
    updateProgress(4);
    const safeEmail = String(email).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    screen.innerHTML = `
      <div class="question email-verification">
        ${renderFlowSummary()}
        <span class="eyebrow">VERIFICACIÓN DE CORREO</span>
        <h2>Confirma tu correo electrónico</h2>
        <p>Enviamos un código de 6 dígitos a <strong>${safeEmail}</strong>. Ingrésalo aquí para continuar con tu solicitud.</p>
        <div class="field">
          <label for="emailOtpCode">Código de verificación</label>
          <input id="emailOtpCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Código de verificación" />
        </div>
        <p class="email-otp-note">El código vence en 10 minutos. Si no lo ves, revisa también la carpeta de correo no deseado.</p>
        <button type="button" class="email-otp-resend" id="resendEmailOtp">Enviar otro código</button>
      </div>
    `;

    const codeInput = document.getElementById("emailOtpCode");
    codeInput?.addEventListener("input", () => {
      codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
    });
    document.getElementById("resendEmailOtp")?.addEventListener("click", async () => {
      const button = document.getElementById("resendEmailOtp");
      if (!button || emailOtpBusy) return;
      button.disabled = true;
      button.textContent = "Enviando...";
      try {
        await callEmailOtpFunction(EMAIL_OTP_SEND_URL, { participant_id: participantId, email });
        button.textContent = "Código enviado";
      } catch (error) {
        button.textContent = "Enviar otro código";
        alert(error.message || "No fue posible reenviar el código.");
      } finally {
        button.disabled = false;
      }
    });
    updateButtons();
  }

  async function verifyApplicantEmailCode() {
    const code = document.getElementById("emailOtpCode")?.value.trim() || "";
    if (!/^\d{6}$/.test(code)) {
      showValidation("Ingresa el código de 6 dígitos que recibiste por correo.");
      document.getElementById("emailOtpCode")?.focus();
      return;
    }

    emailOtpBusy = true;
    nextBtn.disabled = true;
    nextBtn.textContent = "Verificando...";
    try {
      const email = String(applicantData.correo || "").trim().toLowerCase();
      await callEmailOtpFunction(EMAIL_OTP_VERIFY_URL, {
        participant_id: participantId,
        email,
        code
      });
      emailVerifiedFor = email;
      await finishQualification();
    } catch (error) {
      console.error("Error verificando correo:", error);
      showValidation(error.message || "El código no es válido o ya venció.");
    } finally {
      emailOtpBusy = false;
      nextBtn.disabled = false;
      updateButtons();
    }
  }

  async function createZapSignDocument() {
  try {
    const response = await fetch(SUPABASE_FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json",  "apikey": SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({
        participant_id: participantId
      })
    });

    const result = await response.json();
    console.log("Resultado ZapSign:", result);

    if (result.zapsign_sign_url) {
      // Redirige al usuario al link de firma
      window.location.href = result.zapsign_sign_url;
    } else {
      alert("No se pudo generar el documento de firma. Estado: " + result.zapsign_status);
    }
  } catch (error) {
    console.error("Error creando documento ZapSign:", error);
    alert("Ocurrió un error al generar el documento de firma.");
  }
}



  /* =======================================================
     COMPARTIR FORMULARIO
  ======================================================= */

async function shareApplicationForm() {

  const shareUrl = window.location.href;

  const shareTitle =
    "Solicitud de crédito | Arrankar";

  const shareText =
    `¡Hola! Te escribo porque estoy en el proceso de comprar un vehículo con Arrankar. Para avanzar con la financiación, me sugirieron realizar la precalificación con el apoyo de un familiar que tenga buen historial crediticio.

¿Me ayudarías diligenciando este formulario rápido? Solo toma 2 minutos y es para evaluar la viabilidad digital:

${shareUrl}

¡Mil gracias por la ayuda! Me avisas apenas lo mires.`;

  /*
    ============================================================
    CELULAR
    ============================================================
  */

  const isMobile =
    /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|Mobile/i.test(
      navigator.userAgent
    );

  if (
    isMobile &&
    navigator.share
  ) {

    try {

      await navigator.share({
        title: shareTitle,
        text: shareText
      });

      return;

    } catch (error) {

      if (
        error?.name === "AbortError"
      ) {
        return;
      }

    }
  }

  /*
    ============================================================
    PC
    ============================================================
    Intentamos copiar automáticamente el mensaje.
  */

  try {

    if (
      navigator.clipboard &&
      navigator.clipboard.writeText
    ) {

      await navigator.clipboard.writeText(
        shareText
      );

      showShareApplicationModal({
        title: "Formulario listo para compartir",
        message:
          "El mensaje para compartir el formulario se copió correctamente al portapapeles.",
        text: shareText,
        copied: true
      });

      return;
    }

  } catch (error) {

    console.error(
      "Error copiando al portapapeles:",
      error
    );

  }

  /*
    ============================================================
    ÚLTIMO RECURSO
    ============================================================
    Intentamos utilizar el método tradicional de copia.
  */

  const textArea =
    document.createElement("textarea");

  textArea.value =
    shareText;

  textArea.style.position =
    "fixed";

  textArea.style.left =
    "-9999px";

  textArea.style.top =
    "0";

  textArea.style.opacity =
    "0";

  document.body.appendChild(
    textArea
  );

  textArea.focus();
  textArea.select();

  let copiedSuccessfully = false;

  try {

    copiedSuccessfully =
      document.execCommand("copy");

  } catch (error) {

    console.error(
      "No fue posible copiar el mensaje:",
      error
    );

  }

  document.body.removeChild(
    textArea
  );

  /*
    ============================================================
    MOSTRAR MODAL
    ============================================================
  */

  if (copiedSuccessfully) {

    showShareApplicationModal({
      title: "Formulario listo para compartir",
      message:
        "El mensaje para compartir el formulario se copió correctamente al portapapeles.",
      text: shareText,
      copied: true
    });

  } else {

    showShareApplicationModal({
      title: "Comparte el formulario",
      message:
        "No fue posible copiar automáticamente el mensaje. Puedes seleccionarlo y copiarlo manualmente.",
      text: shareText,
      copied: false
    });

  }

}


/*
  ============================================================
  MODAL DE COMPARTIR
  ============================================================
*/

function showShareApplicationModal({
  title,
  message,
  text,
  copied
}) {

  /*
    Si ya existe un modal anterior,
    lo eliminamos.
  */

  const existingModal =
    document.getElementById(
      "shareApplicationModal"
    );

  if (existingModal) {
    existingModal.remove();
  }

  /*
    Crear modal
  */

  const modal =
    document.createElement("div");

  modal.id =
    "shareApplicationModal";

  modal.className =
    "share-application-modal-overlay";

  modal.innerHTML = `
    <div
      class="share-application-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shareApplicationModalTitle"
    >

      <button
        type="button"
        class="share-application-modal-close"
        aria-label="Cerrar"
      >
        ×
      </button>

      <div class="share-application-modal-icon">
        ${copied ? "✓" : "↗"}
      </div>

      <h2 id="shareApplicationModalTitle">
        ${title}
      </h2>

      <p class="share-application-modal-message">
        ${message}
      </p>

      <textarea
        class="share-application-modal-text"
        readonly
      >${text}</textarea>

      <div class="share-application-modal-actions">

        <button
          type="button"
          class="share-application-copy-button"
        >
          ${copied ? "Copiar nuevamente" : "Copiar mensaje"}
        </button>

        <button
          type="button"
          class="share-application-close-button"
        >
          Entendido
        </button>

      </div>

    </div>
  `;

  document.body.appendChild(
    modal
  );

  const textArea =
    modal.querySelector(
      ".share-application-modal-text"
    );

  const closeModal = () => {

    modal.classList.add(
      "closing"
    );

    setTimeout(() => {

      modal.remove();

    }, 180);

  };

  /*
    Cerrar con X
  */

  modal
    .querySelector(
      ".share-application-modal-close"
    )
    .addEventListener(
      "click",
      closeModal
    );

  /*
    Botón Entendido
  */

  modal
    .querySelector(
      ".share-application-close-button"
    )
    .addEventListener(
      "click",
      closeModal
    );

  /*
    Copiar nuevamente
  */

  modal
    .querySelector(
      ".share-application-copy-button"
    )
    .addEventListener(
      "click",
      async () => {

        try {

          await navigator.clipboard.writeText(
            text
          );

          const button =
            modal.querySelector(
              ".share-application-copy-button"
            );

          button.textContent =
            "✓ Mensaje copiado";

          button.classList.add(
            "copied"
          );

          setTimeout(() => {

            button.textContent =
              "Copiar nuevamente";

            button.classList.remove(
              "copied"
            );

          }, 2200);

        } catch (error) {

          /*
            Si falla el clipboard,
            seleccionamos el texto para
            facilitar la copia manual.
          */

          textArea.focus();
          textArea.select();

        }

      }
    );

  /*
    Cerrar haciendo clic fuera
    del contenido.
  */

  modal.addEventListener(
    "click",
    (event) => {

      if (
        event.target === modal
      ) {
        closeModal();
      }

    }
  );

  /*
    ESC para cerrar
  */

  const handleEscape =
    (event) => {

      if (
        event.key === "Escape"
      ) {

        closeModal();

        document.removeEventListener(
          "keydown",
          handleEscape
        );

      }

    };

  document.addEventListener(
    "keydown",
    handleEscape
  );

}


  /* =======================================================
     BOTONES
  ======================================================= */

function updateButtons() {

  persistDraft();

  /*
    Por defecto:
    - volver visible excepto bienvenida
    - botón principal visible
  */

  backBtn.hidden =
    flow === "welcome" ||
    (flow === "final-result" && qualificationResult?.status !== "red");

  nextBtn.hidden =
    false;


    /* ---------------------------------------------------
       BIENVENIDA
    --------------------------------------------------- */

    if (
      flow === "welcome"
    ) {

      nextBtn.textContent =
        "Comenzar →";

      return;

    }


    /* ---------------------------------------------------
       SIMULACIÓN
    --------------------------------------------------- */

    if (
      flow === "simulation"
    ) {

      nextBtn.textContent =
        simulationStep === getLastSimulationStep()
          ? "Calcular →"
          : "Continuar →";

      return;

    }


    /* ---------------------------------------------------
       RESULTADO SIMULACIÓN
    --------------------------------------------------- */

    if (
      flow === "simulation-result"
    ) {

      nextBtn.textContent =
        "Continuar con mi solicitud →";

      return;

    }


    /* ---------------------------------------------------
       DATOS COMPLETOS DEL SOLICITANTE
    --------------------------------------------------- */

    if (flow === "applicant-data") {

      nextBtn.textContent =
        "Guardar y continuar →";

      return;

    }


    if (flow === "email-verification") {
      nextBtn.textContent = "Verificar y continuar →";
      return;
    }

    /* ---------------------------------------------------
       PRECALIFICACIÓN
    --------------------------------------------------- */

    if (
      flow === "qualification"
    ) {

      nextBtn.textContent =
        qualificationStep ===
        QUESTIONS.length - 1
          ? (
              answers.credit_history === "current_arrears"
                ? "Ver resultado →"
                : "Completar mis datos →"
            )
          : "Continuar →";

      return;

    }


    /* ---------------------------------------------------
       RESULTADO FINAL
    --------------------------------------------------- */

    if (flow === "final-result") {

      if (qualificationResult?.status === "yellow") {
        nextBtn.textContent =
          "Continuar con mi familiar →";
        return;
      }

      if (qualificationResult?.status === "green") {
        nextBtn.textContent =
          "Continuar con la firma →";
        return;
      }

      if (qualificationResult?.status === "red") {
        nextBtn.textContent =
          "Enviar formulario a un familiar";
        backBtn.hidden = false;
        backBtn.textContent =
          "Iniciar otra solicitud";
        return;
      }
    }


    /* ---------------------------------------------------
       CODEUDOR
    --------------------------------------------------- */

    if (
      flow === "codeudor"
    ) {

      nextBtn.textContent =
        "Continuar con la firma →";

      return;

    }


    /* ---------------------------------------------------
       FIRMA
    --------------------------------------------------- */

    if (
      flow === "signature"
    ) {

      nextBtn.textContent =
        "Nueva solicitud";

      return;

    }

  }


  /* =======================================================
     BIENVENIDA
  ======================================================= */

  function renderWelcome() {

    flow =
      "welcome";


    updateProgress(
      0,
      -1
    );


    setInfoVisibility(
      true
    );


    screen.innerHTML = `

      <div class="intro">

        <span class="eyebrow">
          SOLICITUD DE CRÉDITO
        </span>

        <h1>
          Adquiere tu financiación
        </h1>

        <p>
          Empieza con un formulario sencillo para tu vehículo,
          el valor que deseas financiar y el plazo que tienes
          en mente.
        </p>


        <div class="email-field">

          <label for="participantEmail">
            Antes de empezar, necesitamos tu correo electrónico
          </label>

          <input
            id="participantEmail"
            type="email"
            placeholder="tu correo electrónico"
            autocomplete="email"
            value="${participantEmail}"
          >

        </div>


<div class="privacy-consent">

  <label class="privacy-checkbox">

    <input
      type="checkbox"
      id="privacyConsent"
    >

    <span class="privacy-checkmark"></span>

    <span class="privacy-text">

      Acepto la
      <button
        type="button"
        class="privacy-link-button"
        id="openPrivacyModal"
      >
        Política de Tratamiento de Datos Personales y Privacidad
      </button>

      y autorizo el tratamiento de mis datos.

    </span>

  </label>

</div>


        <div class="welcome-points">

          <div class="welcome-point">

            <span class="welcome-number">
              01
            </span>

            <span>
              Selecciona tu vehículo y sus condiciones.
            </span>

          </div>


          <div class="welcome-point">

            <span class="welcome-number">
              02
            </span>

            <span>
              Define el valor de entrada y el plazo.
            </span>

          </div>


          <div class="welcome-point">

            <span class="welcome-number">
              03
            </span>

            <span>
              Conoce una cuota mensual referencial.
            </span>

          </div>

        </div>


        <p class="prototype-note">

          Esto es referencial y no constituye una
          aprobación de crédito. Las condiciones finales estarán
          sujetas a validación.

        </p>

      </div>

    `;


    updateButtons();

  }


  /* =======================================================
     RESUMEN DE PASOS COMPLETADOS
  ======================================================= */

  function escapeSummaryText(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getSummaryItems() {
    const items = [];

    if (participantEmail) {
      items.push({
        label: "Correo electrónico",
        value: participantEmail
      });
    }

    if (simulation.vehicleType) {
      items.push({
        label: "Vehículo",
        value: simulation.vehicleType === "car" ? "Automóvil" : "Moto"
      });
    }

    if (simulation.vehicleCondition) {
      items.push({
        label: "Condición",
        value: simulation.vehicleCondition === "new" ? "Nuevo" : "Usado"
      });
    }

    if (
      simulation.vehicleCondition === "used" &&
      simulation.vehicleYear
    ) {
      items.push({
        label: "Año del vehículo",
        value: simulation.vehicleYear
      });
    }

    if (simulation.vehicleValue > 0) {
      items.push({
        label: "Valor del vehículo",
        value: formatCOP(simulation.vehicleValue)
      });
    }

    const downPaymentStep =
      simulation.vehicleCondition === "used"
        ? 4
        : 3;

    if (simulation.downPayment > 0 || simulationStep >= downPaymentStep || flow !== "simulation") {
      if (simulation.downPayment >= 0 && (simulation.downPayment > 0 || simulationStep >= downPaymentStep || flow !== "simulation")) {
        items.push({
          label: "Cuota inicial",
          value: formatCOP(simulation.downPayment)
        });
      }
    }

    if (simulation.term) {
      items.push({
        label: "Plazo",
        value: `${simulation.term} meses`
      });
    }

    if (answers.credit_history) {
      const historyLabels = {
        current_arrears: "Reporte negativo activo",
        paid_report: "Reporte pagado / paz y salvo",
        none: "No tengo reportes negativos actualmente"
      };

      items.push({
        label: "Historial crediticio",
        value: historyLabels[answers.credit_history] || answers.credit_history
      });
    }

    if (answers.employment) {
      const employmentLabels = {
        employee: "Empleado",
        independent: "Independiente",
        pensioner: "Pensionado",
        rentier: "Rentista",
        farmer: "Agricultor",
        transporter: "Transportador",
        partner: "Socio"
      };

      items.push({
        label: "Actividad u ocupación",
        value: employmentLabels[answers.employment] || answers.employment
      });
    }

    if (answers.activity_months_range) {
      items.push({
        label: "Antigüedad",
        value: answers.activity_months_label || answers.activity_months_range
      });
    }

    if (answers.monthly_income) {
      items.push({
        label: "Ingresos mensuales",
        value: formatCOP(answers.monthly_income)
      });
    }

    return items;
  }

  function getVisibleSummaryItems() {
    const items = getSummaryItems();

    if (flow === "simulation") {
      // Durante la simulación solo mostramos lo que ya se confirmó.
      const maxItems = Math.min(simulationStep + 1, getLastSimulationStep() + 1);
      return items.slice(0, maxItems);
    }

    // En precalificación, resultado y codeudor mostramos toda la información
    // anterior para que el usuario conserve el contexto del proceso.
    return items;
  }

  function renderFlowSummary() {
    const items = getVisibleSummaryItems();

    if (!items.length) {
      return "";
    }

    return `
      <div class="flow-summary" aria-label="Resumen de información completada">
        <div class="flow-summary-title">Lo que ya has completado</div>
        <div class="flow-summary-list">
          ${items.map(item => `
            <div class="flow-summary-item">
              <span class="flow-summary-check" aria-hidden="true">✓</span>
              <div class="flow-summary-content">
                <span class="flow-summary-label">${escapeSummaryText(item.label)}</span>
                <strong>${escapeSummaryText(item.value)}</strong>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  /* =======================================================
     SIMULACIÓN
  =======================================================
  */

  // El flujo de usados tiene un paso adicional (año).
  // Nuevos: tipo -> condición -> valor -> cuota inicial -> plazo.
  // Usados: tipo -> condición -> año -> valor -> cuota inicial -> plazo.
  function getLastSimulationStep() {
    return simulation.vehicleCondition === "used" ? 5 : 4;
  }

  function renderSimulation() {

    flow =
      "simulation";


    setInfoVisibility(
      false
    );


    let stage = 0;


    if (
      simulationStep === 0
    ) {

      stage = 0;

    }

    else if (
      simulationStep === 1
    ) {

      stage = 1;

    }

    else {

      stage = 2;

    }


    updateProgress(stage);

    updateButtons();


    if (
      simulationStep === 0
    ) {

      renderVehicleType();

      return;

    }


    if (
      simulationStep === 1
    ) {

      renderVehicleCondition();

      return;

    }


    if (simulation.vehicleCondition === "used") {

      if (simulationStep === 2) {
        renderVehicleYear();
        return;
      }

      if (simulationStep === 3) {
        renderVehicleValue();
        return;
      }

      if (simulationStep === 4) {
        renderDownPayment();
        return;
      }

      if (simulationStep === 5) {
        renderTerm();
        return;
      }

    } else {

      if (simulationStep === 2) {
        renderVehicleValue();
        return;
      }

      if (simulationStep === 3) {
        renderDownPayment();
        return;
      }

      if (simulationStep === 4) {
        renderTerm();
        return;
      }

    }

  }


  /* =======================================================
     TIPO VEHÍCULO
  ======================================================= */

  function renderVehicleType() {

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          INICIO
        </span>

        <h2>
          ¿Qué vehículo quieres financiar?
        </h2>

        <p>
          Selecciona el tipo de vehículo que deseas adquirir.
        </p>


        <div class="options">

          <button
            type="button"
            class="option ${
              simulation.vehicleType === "car"
                ? "selected"
                : ""
            }"
            data-value="car"
          >
            Automóvil
          </button>


          <button
            type="button"
            class="option ${
              simulation.vehicleType === "motorcycle"
                ? "selected"
                : ""
            }"
            data-value="motorcycle"
          >
            Moto
          </button>

        </div>

      </div>

    `;


    bindOptionButtons(
      ".option",
      value => {

        simulation.vehicleType =
          value;


        const availableTerms =
          getAvailableTermOptions();


        if (
          simulation.term &&
          !availableTerms.includes(
            Number(simulation.term)
          )
        ) {

          simulation.term = 0;

        }

      }
    );

  }


  /* =======================================================
     NUEVO / USADO
  ======================================================= */

  function renderVehicleCondition() {

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          VEHÍCULO
        </span>

        <h2>
          ¿El vehículo es nuevo o usado?
        </h2>

        <p>
          Indica la condición del vehículo que quieres financiar.
        </p>


        <div class="options">

          <button
            type="button"
            class="option ${
              simulation.vehicleCondition === "new"
                ? "selected"
                : ""
            }"
            data-value="new"
          >
            Nuevo
          </button>


          <button
            type="button"
            class="option ${
              simulation.vehicleCondition === "used"
                ? "selected"
                : ""
            }"
            data-value="used"
          >
            Usado
          </button>

        </div>

      </div>

    `;


    bindOptionButtons(
      ".option",
      value => {

        simulation.vehicleCondition =
          value;

        if (value === "new") {
          simulation.vehicleYear = "";
        }


        const availableTerms =
          getAvailableTermOptions();


        if (
          simulation.term &&
          !availableTerms.includes(
            Number(simulation.term)
          )
        ) {

          simulation.term = 0;

        }

      }
    );

  }


  /* =======================================================
     AÑO VEHÍCULO USADO
  ======================================================= */

  function getVehicleYearOptions() {

    /*
      Rango dinámico:
      diez años hacia atrás hasta un año adelante.

      En 2026:
      2016 a 2027.

      El rango se actualiza automáticamente
      cuando cambia el año calendario.
    */

    const currentYear =
      new Date().getFullYear();

    const minimumYear =
      currentYear - 10;

    const maximumYear =
      currentYear + 1;

    const years = [];

    for (
      let year = maximumYear;
      year >= minimumYear;
      year--
    ) {
      years.push(year);
    }

    return years;

  }


  function renderVehicleYear() {

    const availableYears =
      getVehicleYearOptions();

    if (
      simulation.vehicleYear &&
      !availableYears.includes(
        Number(simulation.vehicleYear)
      )
    ) {
      simulation.vehicleYear = "";
    }

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          VEHÍCULO
        </span>

        <h2>
          ¿De qué año es el vehículo?
        </h2>

        <p>
          Selecciona el año del vehículo que quieres financiar.
        </p>

        <div class="field">

          <label for="vehicleYear">
            Año del vehículo
          </label>

          <select
            id="vehicleYear"
          >

            <option value="">
              Selecciona una opción
            </option>

            ${availableYears.map(year => `
              <option
                value="${year}"
                ${
                  Number(simulation.vehicleYear) === year
                    ? "selected"
                    : ""
                }
              >
                ${year}
              </option>
            `).join("")}

          </select>

        </div>

      </div>

    `;

    const input =
      document.getElementById("vehicleYear");

    if (!input) {
      return;
    }

    input.addEventListener(
      "change",
      function () {

        simulation.vehicleYear =
          this.value;

      }
    );

  }


  /* =======================================================
     VALOR VEHÍCULO
  ======================================================= */

  function renderVehicleValue() {

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          FINANCIACIÓN
        </span>

        <h2>
          ¿Cuál es el valor del vehículo?
        </h2>

        <p>
          Ingresa un valor aproximado del vehículo que deseas
          financiar.
        </p>


        <div class="field">

          <label for="vehicleValue">
            Valor del vehículo
          </label>

<div class="currency-input">

  <span class="currency-symbol">$</span>

  <input
    id="vehicleValue"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    placeholder="Ej. 60.000.000"
    value="${
      simulation.vehicleValue
        ? new Intl.NumberFormat("es-CO").format(
            simulation.vehicleValue
          )
        : ""
    }"
  >

</div>

        </div>

      </div>

    `;


    bindCurrencyInput(
      "vehicleValue"
    );

  }


  /* =======================================================
     CUOTA INICIAL
  ======================================================= */

  function renderDownPayment() {

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          FINANCIACIÓN
        </span>

        <h2>
          ¿Cuánto quieres dar de entrada?
        </h2>

        <p>
          Indica el valor que aportarías como cuota inicial.
        </p>


        <div class="field">

          <label for="downPayment">
            Cuota inicial
          </label>

<div class="currency-input">

  <span class="currency-symbol">$</span>

  <input
    id="downPayment"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    placeholder="Ej. 15.000.000"
    value="${
      simulation.downPayment
        ? new Intl.NumberFormat("es-CO").format(
            simulation.downPayment
          )
        : ""
    }"
  >

</div>

        </div>

      </div>

    `;


    bindCurrencyInput(
      "downPayment"
    );

  }


  /* =======================================================
     PLAZO
  ======================================================= */

  function renderTerm() {

    const availableTerms =
      getAvailableTermOptions();


    if (
      simulation.term &&
      !availableTerms.includes(
        Number(simulation.term)
      )
    ) {

      simulation.term = 0;

    }


    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          FINANCIACIÓN
        </span>

        <h2>
          ¿En cuánto tiempo quieres financiarlo?
        </h2>

        <p>
          Selecciona el plazo.
        </p>


        <div class="options term-options">

          ${availableTerms.map(
            term => `

              <button
                type="button"
                class="option ${
                  simulation.term === term
                    ? "selected"
                    : ""
                }"
                data-value="${term}"
              >
                ${term} meses
              </button>

            `
          ).join("")}

        </div>

      </div>

    `;


    bindOptionButtons(
      ".option",
      value => {

        simulation.term =
          Number(value);

      }
    );

  }


  /* =======================================================
     INPUT MONEDA
  ======================================================= */

function bindCurrencyInput(inputId) {

  const input = document.getElementById(inputId);

  if (!input) return;


  input.addEventListener("input", function () {

    // Dejar únicamente números
    const digits = this.value.replace(/\D/g, "");

    // Si está vacío
    if (!digits) {

      this.value = "";

      if (inputId === "vehicleValue") {
        simulation.vehicleValue = 0;
      }

      if (inputId === "downPayment") {
        simulation.downPayment = 0;
      }

      return;
    }


    // Convertir a número
    const numericValue = Number(digits);


    // Formato colombiano
    this.value =
      new Intl.NumberFormat("es-CO").format(
        numericValue
      );


    // Guardar como número limpio
    if (inputId === "vehicleValue") {

      simulation.vehicleValue =
        numericValue;

    }


    if (inputId === "downPayment") {

      simulation.downPayment =
        numericValue;

    }

  });


  // Evitar pegar caracteres no numéricos
  input.addEventListener("paste", function (event) {

    event.preventDefault();

    const pastedText =
      event.clipboardData
        .getData("text")
        .replace(/\D/g, "");

    if (!pastedText) return;


    const numericValue =
      Number(pastedText);


    this.value =
      new Intl.NumberFormat("es-CO").format(
        numericValue
      );


    if (inputId === "vehicleValue") {

      simulation.vehicleValue =
        numericValue;

    }


    if (inputId === "downPayment") {

      simulation.downPayment =
        numericValue;

    }

  });

}


  /* =======================================================
     OPCIONES
  ======================================================= */

  function bindOptionButtons(
    selector,
    callback
  ) {

    const buttons =
      document.querySelectorAll(
        selector
      );


    buttons.forEach(
      button => {

        button.addEventListener(
          "click",
          () => {

            buttons.forEach(
              item => {

                item.classList.remove(
                  "selected"
                );

              }
            );


            button.classList.add(
              "selected"
            );


            callback(
              button.dataset.value
            );

            persistDraft();

          }
        );

      }
    );

  }


  /* =======================================================
     VALIDACIÓN SIMULACIÓN
  ======================================================= */

  function validateSimulationStep() {

    if (
      simulationStep === 0
    ) {

      if (
        !simulation.vehicleType
      ) {

        showValidation(
          "Selecciona si quieres financiar un automóvil o una moto."
        );

        return false;

      }

    }


    if (
      simulationStep === 1
    ) {

      if (
        !simulation.vehicleCondition
      ) {

        showValidation(
          "Selecciona si el vehículo es nuevo o usado."
        );

        return false;

      }

    }


    // USADO: paso 2 = año
    if (
      simulation.vehicleCondition === "used" &&
      simulationStep === 2
    ) {

      const input =
        document.getElementById("vehicleYear");

      const year =
        input?.value.trim() || "";

      if (!/^\d{4}$/.test(year)) {

        showValidation(
          "Ingresa el año del vehículo en formato de cuatro dígitos."
        );

        return false;

      }

      simulation.vehicleYear =
        year;

      return true;

    }


    // NUEVO: paso 2 = valor del vehículo.
    // USADO: paso 3 = valor del vehículo.
    const vehicleValueStep =
      simulation.vehicleCondition === "used"
        ? 3
        : 2;

    if (
      simulationStep === vehicleValueStep
    ) {

      const value =
        parseCOP(
          getInputValue("vehicleValue")
        );

      if (
        value <= 0
      ) {

        showValidation(
          "Ingresa el valor del vehículo."
        );

        return false;

      }

      simulation.vehicleValue =
        value;

      return true;

    }


    // NUEVO: paso 3 = cuota inicial.
    // USADO: paso 4 = cuota inicial.
    const downPaymentStep =
      simulation.vehicleCondition === "used"
        ? 4
        : 3;

    if (
      simulationStep === downPaymentStep
    ) {

      const downPayment =
        parseCOP(
          getInputValue("downPayment")
        );

      if (
        downPayment >
        simulation.vehicleValue
      ) {

        showValidation(
          "La cuota inicial no puede ser mayor al valor del vehículo."
        );

        return false;

      }

      const minimumDownPaymentPercent =
        getMinimumDownPaymentPercent();

      const minimumDownPayment =
        getMinimumDownPayment();

      if (
        minimumDownPaymentPercent > 0 &&
        downPayment < minimumDownPayment
      ) {

        showValidation(
          `Para un vehículo usado modelo ${simulation.vehicleYear}, la cuota inicial mínima es del ${minimumDownPaymentPercent}% (${formatCOP(
            minimumDownPayment
          )}).`
        );

        return false;

      }

      simulation.downPayment =
        downPayment;

      return true;

    }


    // NUEVO: paso 4 = plazo.
    // USADO: paso 5 = plazo.
    const termStep =
      getLastSimulationStep();

    if (
      simulationStep === termStep
    ) {

      if (
        !simulation.term
      ) {

        showValidation(
          "Selecciona un plazo para continuar."
        );

        return false;

      }

      const availableTerms =
        getAvailableTermOptions();

      if (
        !availableTerms.includes(
          Number(simulation.term)
        )
      ) {

        showValidation(
          "El plazo seleccionado no está disponible para este vehículo."
        );

        return false;

      }

      return true;

    }


    return true;

  }

  /* =======================================================
     MODALES Y VALIDACIÓN VISUAL
  ======================================================= */

  function closeFinancialModal() {
    const modal = document.getElementById("financialModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function showFinancialModal({ title, message, buttonText = "Entendido", onConfirm = closeFinancialModal, secondaryText = "", onSecondary = null }) {
    let modal = document.getElementById("financialModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "financialModal";
      modal.className = "financial-modal";
      modal.setAttribute("aria-hidden", "true");
      modal.innerHTML = `
        <div class="financial-modal__backdrop" data-financial-modal-close></div>
        <div class="financial-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="financialModalTitle">
          <button type="button" class="financial-modal__close" aria-label="Cerrar" data-financial-modal-close>×</button>
          <div class="financial-modal__icon">!</div>
          <h2 id="financialModalTitle"></h2>
          <p class="financial-modal__message"></p>
          <div class="financial-modal__actions">
            <button type="button" class="financial-modal__secondary" hidden></button>
            <button type="button" class="financial-modal__primary"></button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      modal.querySelectorAll("[data-financial-modal-close]").forEach(el => el.addEventListener("click", closeFinancialModal));
    }
    modal.querySelector("#financialModalTitle").textContent = title;
    modal.querySelector(".financial-modal__message").textContent = message;
    const primary = modal.querySelector(".financial-modal__primary");
    const secondary = modal.querySelector(".financial-modal__secondary");
    primary.textContent = buttonText;
    primary.onclick = () => { closeFinancialModal(); onConfirm(); };
    secondary.hidden = !secondaryText;
    secondary.textContent = secondaryText;
    secondary.onclick = () => { closeFinancialModal(); if (onSecondary) onSecondary(); };
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    window.setTimeout(() => primary.focus(), 50);
  }

  function showInsufficientIncomeModal() {
    showFinancialModal({
      title: "Necesitamos revisar tus ingresos",
      message: "Para continuar con la solicitud, los ingresos mensuales registrados deben ser de al menos $2.626.357,50. En este momento, los ingresos que registraste están por debajo de ese valor. Verifica que la información ingresada sea correcta. Si estos son tus ingresos reales, puedes solicitarle a un familiar que cumpla con las condiciones de ingresos e historial crediticio que realice la solicitud.",
      buttonText: "Entendido"
    });
  }

  function showInitialIncomeWarningModal() {
    showFinancialModal({
      title: "Revisa tus ingresos",
      message: "Para continuar con el proceso, tus ingresos mensuales deben ser de al menos $2.626.357,50. Si tus ingresos son inferiores a este valor, no es necesario que completes el formulario adicional.",
      buttonText: "Entendido"
    });
  }

  function showPaymentCapacityModal(recommendedTerm) {
    if (recommendedTerm) {
      const message = `La cuota estimada supera el 30% de tus ingresos mensuales. Puedes aumentar el plazo a ${recommendedTerm} meses para ajustarla a tu capacidad de pago.`;
      showFinancialModal({
        title: "Ajustemos el plazo de tu solicitud",
        message,
        buttonText: "Cambiar plazo",
        onConfirm: () => {
          simulationStep = getLastSimulationStep();
          flow = "simulation";
          renderSimulation();
        },
        secondaryText: "Entendido",
        onSecondary: closeFinancialModal
      });
      return;
    }

    showFinancialModal({
      title: "Necesitamos revisar tu capacidad de pago",
      message: "La cuota estimada supera el 30% de tus ingresos mensuales incluso con el plazo disponible. Verifica que los ingresos registrados sean correctos o puedes sumar los ingresos de un familiar para continuar con el proceso.",
      buttonText: "Entendido",
      onConfirm: closeFinancialModal,
      secondaryText: "Sumar ingresos con un familiar",
      onSecondary: () => {
        familyIncomeFlowRequested = true;
        finishQualification();
      }
    });
  }

  function showValidation(
    message
  ) {

    let notice =
      document.querySelector(
        ".validation-message"
      );


    if (!notice) {

      notice =
        document.createElement(
          "div"
        );


      notice.className =
        "validation-message";


      screen.appendChild(
        notice
      );

    }


    notice.textContent =
      message;

  }


  function clearValidation() {

    const notice =
      document.querySelector(
        ".validation-message"
      );


    if (notice) {

      notice.remove();

    }

  }


  /* =======================================================
     CÁLCULO SIMULACIÓN
  ======================================================= */

  function calculateSimulation() {

    const financed =
      Math.max(
        0,
        simulation.vehicleValue -
        simulation.downPayment
      );


    const months =
      Number(
        simulation.term
      );


    const monthlyRate =
      Number(
        BUSINESS_RULES
          .simulation
          .monthlyRate
      );


    let monthlyPayment = 0;


    if (
      financed > 0 &&
      months > 0
    ) {

      if (
        monthlyRate === 0
      ) {

        monthlyPayment =
          financed / months;

      }

      else {

        const factor =
          Math.pow(
            1 + monthlyRate,
            months
          );


        monthlyPayment =
          financed *
          (
            monthlyRate *
            factor
          ) /
          (
            factor - 1
          );

      }

    }


    simulation.financedAmount =
      Math.round(
        financed
      );


    simulation.monthlyPayment =
      Math.round(
        monthlyPayment
      );

  }


  /* =======================================================
     RESULTADO SIMULACIÓN
  ======================================================= */

  function renderSimulationResult() {

    flow =
      "simulation-result";


    setInfoVisibility(
      false
    );


    updateProgress(
      2
    );


    screen.innerHTML = `

      <div class="simulation-result">

        <span class="eyebrow">
          RESULTADO
        </span>

        <h2>
          Esta sería tu financiación aproximada
        </h2>

        <p>
          Estos valores son referenciales y sirven para que
          conozcas el escenario antes de iniciar la
          precalificación.
        </p>


        <div class="summary-grid">

          <div class="summary-item">

            <span class="summary-label">
              Vehículo
            </span>

            <strong>
              ${
                simulation.vehicleType === "car"
                  ? "Automóvil"
                  : "Moto"
              }
            </strong>

          </div>


          <div class="summary-item">

            <span class="summary-label">
              Condición
            </span>

            <strong>
              ${
                simulation.vehicleCondition === "new"
                  ? "Nuevo"
                  : "Usado"
              }
            </strong>

          </div>


          ${
            simulation.vehicleCondition === "used"
              ? `
                <div class="summary-item">

                  <span class="summary-label">
                    Año vehículo
                  </span>

                  <strong>
                    ${simulation.vehicleYear}
                  </strong>

                </div>
              `
              : ""
          }


          <div class="summary-item">

            <span class="summary-label">
              Valor vehículo
            </span>

            <strong>
              ${formatCOP(
                simulation.vehicleValue
              )}
            </strong>

          </div>


          <div class="summary-item">

            <span class="summary-label">
              Cuota inicial
            </span>

            <strong>
              ${formatCOP(
                simulation.downPayment
              )}
            </strong>

          </div>


          <div class="summary-item">

            <span class="summary-label">
              Monto a financiar
            </span>

            <strong>
              ${formatCOP(
                simulation.financedAmount
              )}
            </strong>

          </div>


          <div class="summary-item">

            <span class="summary-label">
              Plazo
            </span>

            <strong>
              ${simulation.term} meses
            </strong>

          </div>

        </div>


        <div class="summary-payment">

          <span>
            Cuota mensual referencial
          </span>

          <strong>
            ${formatCOP(
              simulation.monthlyPayment
            )}
          </strong>

        </div>


<div class="notice">
 
<strong>
Información importante
</strong>
 
<p>
El monto aprobado y la tasa dependerán de tu información financiera y nuestro análisis crediticio.
</p>
 
<p>
El valor indicado no incluye seguros.
</p>
 
</div>


        <div class="simulation-next-message">

          <p>
            Si este escenario te interesa, podemos continuar
            con unas preguntas para conocer tu perfil.
          </p>

        </div>

      </div>

    `;


    updateButtons();

  }


  /* =======================================================
     PRECALIFICACIÓN
  ======================================================= */

  function renderQualification() {

    flow =
      "qualification";


    setInfoVisibility(
      false
    );


    const question =
      QUESTIONS[
        qualificationStep
      ];


    let stage = 3;


    if (
      qualificationStep ===
      QUESTIONS.length - 1
    ) {

      stage = 4;

    }


    updateProgress(
      stage
    );


    updateButtons();


    if (!question) {

      finishQualification();

      return;

    }


    if (
      question.type === "choice"
    ) {

      renderChoiceQuestion(
        question
      );

      return;

    }


    renderInputQuestion(
      question
    );

  }


  /* =======================================================
     PREGUNTA OPCIONES
  ======================================================= */

  function renderChoiceQuestion(
    question
  ) {

    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          PRECALIFICACIÓN
        </span>

        <h2>
          ${question.title}
        </h2>

        <p>
          ${question.text}
        </p>


        <div class="options">

          ${question.options.map(
            option => `

              <button
                type="button"
                class="option ${
                  answers[question.id] ===
                  option.value
                    ? "selected"
                    : ""
                }"
                data-value="${option.value}"
              >
                ${option.label}
              </button>

            `
          ).join("")}

        </div>

      </div>

    `;


    bindOptionButtons(
      ".option",
      value => {

        answers[
          question.id
        ] = value;

      }
    );

  }


  /* =======================================================
     PREGUNTA INPUT
  ======================================================= */

  function renderInputQuestion(
    question
  ) {

    const existingValue =
      answers[
        question.id
      ] ?? "";


    /* ---------------------------------------------------
       ANTIGÜEDAD
    --------------------------------------------------- */

    if (
      question.id ===
      "activity_months"
    ) {

      screen.innerHTML = `

        <div class="question">

          <span class="eyebrow">
            PRECALIFICACIÓN
          </span>

          <h2>
            ${question.title}
          </h2>

          <p>
            ${question.text}
          </p>


          <div class="field">

            <label for="qualificationInput">
              ${question.title}
            </label>


            <select
              id="qualificationInput"
              data-question-id="${question.id}"
              autocomplete="off"
            >

              <option value="">
                Selecciona una opción
              </option>


              ${ACTIVITY_OPTIONS.map(
                option => `

                  <option
                    value="${option.value}"
                    ${
                      answers.activity_months_range ===
                      option.value
                        ? "selected"
                        : ""
                    }
                  >
                    ${option.label}
                  </option>

                `
              ).join("")}

            </select>

          </div>

        </div>

      `;


      return;

    }


    const isCurrency =
      question.type ===
      "currency";


    const value =
      isCurrency &&
      existingValue

        ? new Intl.NumberFormat(
            "es-CO"
          ).format(
            existingValue
          )

        : existingValue;


    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          PRECALIFICACIÓN
        </span>

        <h2>
          ${question.title}
        </h2>

        <p>
          ${question.text}
        </p>


        <div class="field">

          <label for="qualificationInput">
            ${question.title}
          </label>


${
  question.type === "currency"
    ? `
      <div class="currency-input">

        <span class="currency-symbol">$</span>

        <input
          id="qualificationInput"
          data-question-id="${question.id}"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          placeholder="${question.placeholder || ""}"
          value="${value}"
        >

      </div>
    `
    : `
      <input
        id="qualificationInput"
        data-question-id="${question.id}"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        placeholder="${question.placeholder || ""}"
        value="${value}"
      >
    `
}

        </div>

      </div>

    `;


const input =
  document.getElementById(
    "qualificationInput"
  );


if (
  question.type === "currency"
) {

  input.addEventListener(
    "input",
    function () {

      const digits =
        this.value.replace(/\D/g, "");


      if (!digits) {

        this.value = "";

        return;

      }


      const numericValue =
        Number(digits);


      this.value =
        new Intl.NumberFormat(
          "es-CO"
        ).format(
          numericValue
        );

    }
  );

}
else if (
  question.type === "number"
) {

  input.addEventListener(
    "input",
    function () {

      this.value =
        this.value.replace(
          /\D/g,
          ""
        );

    }
  );

}

  }


  const MIN_TOTAL_MONTHLY_INCOME = 2626357.5;


  /* =======================================================
     VALIDACIÓN PRECALIFICACIÓN
  ======================================================= */

  function validateQualificationStep() {

    const question =
      QUESTIONS[
        qualificationStep
      ];


    if (!question) {
      return true;
    }


    /* ---------------------------------------------------
       ANTIGÜEDAD
    --------------------------------------------------- */

    if (
      question.id ===
      "activity_months"
    ) {

      const select =
        document.getElementById(
          "qualificationInput"
        );


      const selectedValue =
        select?.value || "";


      const selectedOption =
        ACTIVITY_OPTIONS.find(
          option =>
            option.value ===
            selectedValue
        );


      if (!selectedOption) {

        showValidation(
          "Selecciona tu antigüedad para continuar."
        );

        return false;

      }


      answers.activity_months_range =
        selectedOption.value;


      answers.activity_months_label =
        selectedOption.label;


      answers.activity_months =
        selectedOption.months;


      return true;

    }


    /* ---------------------------------------------------
       OPCIONES
    --------------------------------------------------- */

    if (
      question.type ===
      "choice"
    ) {

      if (
        !answers[
          question.id
        ]
      ) {

        showValidation(
          "Selecciona una opción para continuar."
        );

        return false;

      }


      return true;

    }


    /* ---------------------------------------------------
       INPUT
    --------------------------------------------------- */

    const input =
      document.getElementById(
        "qualificationInput"
      );


    if (!input) {
      return false;
    }


    const raw =
      input.value.trim();


    if (!raw) {

      showValidation(
        "Completa este campo para continuar."
      );

      return false;

    }


    const numericValue =
      parseCOP(raw);


    if (
      question.type ===
      "number"
    ) {

      if (
        question.min !== undefined &&
        numericValue <
        question.min
      ) {

        showValidation(
          "Ingresa un valor válido."
        );

        return false;

      }

    }


    if (
      question.type ===
      "currency"
    ) {

      if (
        numericValue <= 0
      ) {

        showValidation(
          "Ingresa tus ingresos mensuales."
        );

        return false;

      }

    }


    answers[
      question.id
    ] = numericValue;


    /* ---------------------------------------------------
       INGRESO MÍNIMO ANTES DE ABRIR EL FORMULARIO
       COMPLETO DEL SOLICITANTE
    --------------------------------------------------- */

    if (
      question.id ===
      "monthly_income" &&
      numericValue <
      MIN_TOTAL_MONTHLY_INCOME
    ) {

      showInitialIncomeWarningModal();

      return false;

    }


    return true;

  }


  /* =======================================================
     REGLAS FRONTEND - REFERENCIA
  ======================================================= */

  /*
    IMPORTANTE:

    Esta función queda únicamente como referencia local.

    La decisión oficial continúa viniendo de:
    procesar-solicitud

    No se utiliza para autorizar la solicitud.
  */

  function evaluateQualification() {

    const rules =
      BUSINESS_RULES
        .qualification;


    const history =
      answers.credit_history;


    const months =
      Number(
        answers.activity_months || 0
      );


    const income =
      Number(
        answers.monthly_income || 0
      );


    if (
      rules.red.activeNegativeReport &&
      history ===
      "current_arrears"
    ) {

      return {

        status:
          "red",

        title:
          "No podemos continuar con esta solicitud",

        message:
          "Actualmente registras un reporte negativo activo.",

        reason:
          "En este escenario la solicitud se detiene y no se habilita la firma.",

        template:
          rules.templates.red

      };

    }


    const hasPaidReport =
      rules.yellow.paidReport &&
      history ===
      "paid_report";


    const lowIncome =
      income <=
      rules.yellow.maxIncome;


    const insufficientActivity =
      months <
      rules.yellow.minActivityMonths;


    if (
      hasPaidReport ||
      lowIncome ||
      insufficientActivity
    ) {

      return {

        status:
          "yellow",

        title:
          "Tu solicitud requiere un codeudor",

        message:
          "Tu perfil puede continuar bajo una condición adicional.",

        reason:
          "Para este escenario se requiere un codeudor antes de continuar con la firma.",

        template:
          rules.templates.yellow

      };

    }


    return {

      status:
        "green",

      title:
        "¡Tu perfil puede continuar!",

      message:
        "Tu información cumple las condiciones del escenario ideal del prototipo.",

      reason:
        "Puedes continuar con el proceso principal de solicitud.",

      template:
        rules.templates.green

    };

  }


  /* =======================================================
     SANDBOX RESULTADO
  ======================================================= */

  function saveSandboxResult() {

    const data = {

      email:
        participantEmail,

      fecha:
        new Date().toISOString(),

      vehicleType:
        simulation.vehicleType,

      vehicleCondition:
        simulation.vehicleCondition,

      vehicleValue:
        simulation.vehicleValue,

      downPayment:
        simulation.downPayment,

      financedAmount:
        simulation.financedAmount,

      term:
        simulation.term,

      monthlyPayment:
        simulation.monthlyPayment,

      employment:
        answers.employment || "",

      creditHistory:
        answers.credit_history || "",

      activityMonthsRange:
        answers.activity_months_range || "",

      activityMonthsLabel:
        answers.activity_months_label || "",

      activityMonths:
        answers.activity_months || 0,

      monthlyIncome:
        answers.monthly_income || 0,

      result:
        qualificationResult?.status || "",

      template:
        qualificationResult?.template || ""

    };


    sendSandboxData(
      data
    ).catch(error => {

      console.error(
        "Error guardando resultado sandbox:",
        error
      );

    });

  }



  /* =======================================================
     DATOS COMPLETOS DEL SOLICITANTE
  ======================================================= */

  const APPLICANT_FORM_SECTIONS = [
    {
      title: "Datos personales",
      fields: [
        ["nombreCompleto", "Nombre completo", "text"],
        ["tipoDocumento", "Tipo documento", "select", [
          ["Cédula de ciudadanía", "Cédula de ciudadanía"],
          ["Pasaporte", "Pasaporte"],
          ["Cédula de extranjería", "Cédula de extranjería"],
          ["Permiso por Protección Temporal", "Permiso por Protección Temporal"]
        ]],
        ["numeroDocumento", "Número documento", "number"],
        ["fechaExpedicion", "Fecha expedición", "date"],
        ["genero", "Género", "select", [
          ["Masculino", "Masculino"],
          ["Femenino", "Femenino"]
        ]],
        ["fechaNacimiento", "Fecha nacimiento", "date"],
        ["lugarNacimiento", "Lugar nacimiento", "text"],
        ["nacionalidad", "Nacionalidad", "text"],
        ["estadoCivil", "Estado civil", "select", [
          ["Soltero(a)", "Soltero(a)"],
          ["Casado(a)", "Casado(a)"],
          ["Divorciado(a)", "Divorciado(a)"],
          ["Unión libre", "Unión libre"],
          ["Viudo(a)", "Viudo(a)"]
        ]],
        ["celular", "Celular", "tel"],
        ["correo", "Correo", "email"],
        ["direccion", "Dirección", "text"],
        ["tipoVivienda", "Tipo vivienda", "select", [
          ["Propia", "Propia"],
          ["Arrendada", "Arrendada"],
          ["Familiar", "Familiar"]
        ]],
        ["ciudad", "Ciudad", "text"],
        ["departamento", "Departamento", "text"],
        ["personasCargo", "Personas a cargo", "number"],
        ["nivelEstudios", "Nivel de estudios", "select", [
          ["Primaria", "Primaria"],
          ["Secundaria", "Secundaria"],
          ["Técnico", "Técnico"],
          ["Tecnólogo", "Tecnólogo"],
          ["Universitario", "Universitario"],
          ["Maestría", "Maestría"],
          ["Doctorado", "Doctorado"],
          ["Ninguno", "Ninguno"]
        ]]
      ]
    },
    {
      title: "Información laboral",
      fields: [
        ["ocupacion", "Ocupación", "text"],
        ["tipoContrato", "Tipo contrato", "select", [
          ["Indefinido", "Indefinido"],
          ["Carrera Administrativa", "Carrera Administrativa"],
          ["Fijo", "Fijo"],
          ["Provisional", "Provisional"],
          ["Libre Nombramiento", "Libre Nombramiento"],
          ["Obra o Labor", "Obra o Labor"],
          ["Prestación de Servicios", "Prestación de Servicios"],
          ["Soy el dueño", "Soy el dueño"]
        ]],
        ["empresa", "Empresa", "text"],
        ["nitEmpresa", "NIT empresa", "number"],
        ["actividadEmpresa", "Actividad empresa", "text"],
        ["ciudadEmpresa", "Ciudad empresa", "text"],
        ["telefonoEmpresa", "Teléfono empresa", "tel"],
        ["cargo", "Cargo", "text"],
        ["tiempoActividad", "Tiempo actividad", "text"]
      ]
    },
    {
      title: "Información financiera",
      fields: [
        ["salario", "Salario", "currency"],
        ["otrosIngresos", "Otros ingresos", "currency"],
        ["descripcionOtrosIngresos", "Descripción otros ingresos", "text"],
        ["gastosFinancieros", "Gastos financieros", "currency"],
        ["gastosPersonales", "Gastos personales", "currency"]
      ]
    },
    {
      title: "Patrimonio",
      fields: [
        ["totalActivos", "Total activos", "currency"],
        ["totalPasivos", "Total pasivos", "currency"],
        ["declaraRenta", "Declara renta", "select", [
          ["Sí", "Sí"],
          ["No", "No"]
        ]],
        ["operacionesMonedaExtranjera", "Operaciones moneda extranjera", "select", [
          ["Sí", "Sí"],
          ["No", "No"]
        ]]
      ]
    },
    {
      title: "Bien raíz",
      fields: [
        ["poseeBienRaiz", "Posee bien raíz", "select", [
          ["Sí", "Sí"],
          ["No", "No"]
        ]],
        ["tipoBienRaiz", "Tipo bien raíz", "select", [
          ["Ninguno", "Ninguno"],
          ["Casa", "Casa"],
          ["Apartamento", "Apartamento"],
          ["Bodega", "Bodega"],
          ["Local", "Local"],
          ["Lote", "Lote"]
        ]],
        ["ciudadBien", "Ciudad bien", "text"],
        ["valorBien", "Valor bien", "currency"]
      ]
    },
    {
      title: "Vehículos actuales",
      fields: [
        ["poseeVehiculo", "Posee vehículo", "select", [
          ["Sí", "Sí"],
          ["No", "No"]
        ]],
        ["tipoServicio", "Tipo servicio", "select", [
          ["Público", "Público"],
          ["Particular", "Particular"],
          ["No tengo vehículos", "No tengo vehículos"]
        ]],
        ["tipoVehiculoActual", "Tipo vehículo", "select", [
          ["Automóvil", "Automóvil"],
          ["Motocicleta", "Motocicleta"],
          ["Campero o Camioneta", "Campero o Camioneta"],
          ["Camión", "Camión"],
          ["Tractocamion", "Tractocamion"],
          ["Bus", "Bus"],
          ["Buseta", "Buseta"],
          ["Taxi", "Taxi"],
          ["Colectivo", "Colectivo"],
          ["Maquinaria amarilla", "Maquinaria amarilla"],
          ["Maquinaria agricola", "Maquinaria agricola"]
        ]],
        ["placa", "Placa", "text"],
        ["modelo", "Modelo", "number"],
        ["valorComercial", "Valor comercial", "currency"]
      ]
    },
    {
      title: "Referencias",
      fields: [
        ["referenciaPersonal", "Referencia personal", "text"],
        ["telefonoReferenciaPersonal", "Teléfono referencia", "tel"],
        ["referenciaComercial", "Referencia comercial", "text"],
        ["nitReferenciaComercial", "NIT referencia comercial", "number"],
        ["telefonoReferenciaComercial", "Teléfono referencia comercial", "tel"]
      ]
    }
  ];

  const REQUIRED_APPLICANT_FIELDS = new Set([
    "nombreCompleto",
    "tipoDocumento",
    "numeroDocumento",
    "fechaExpedicion",
    "genero",
    "fechaNacimiento",
    "lugarNacimiento",
    "nacionalidad",
    "estadoCivil",
    "celular",
    "correo",
    "direccion",
    "ciudad",
    "departamento",
    "nivelEstudios",
    "ocupacion",
    "tiempoActividad",
    "salario",
    "declaraRenta",
    "operacionesMonedaExtranjera",
    "poseeBienRaiz",
    "poseeVehiculo",
    "referenciaPersonal",
    "telefonoReferenciaPersonal",
    "referenciaComercial",
    "nitReferenciaComercial",
    "telefonoReferenciaComercial",
    "referenciaPersonal",
"telefonoReferenciaPersonal",
"referenciaComercial",
"nitReferenciaComercial",
"telefonoReferenciaComercial",
  ]);

  function isApplicantFieldRequired(id) {
    if (REQUIRED_APPLICANT_FIELDS.has(id)) {
      return true;
    }

    if (applicantData.poseeBienRaiz === "Sí") {
      return ["tipoBienRaiz", "ciudadBien", "valorBien"].includes(id);
    }

    return false;
  }

  function applicantFieldHtml(id, label, type, options = []) {
    const value = applicantData[id] ?? "";
    const safeValue = String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
    const required = isApplicantFieldRequired(id);
    const requiredMark = required ? " <span aria-hidden=\"true\">*</span>" : "";

    if (type === "select") {
      return `
        <div class="field">
          <label for="applicant_${id}">${label}${requiredMark}</label>
          <select id="applicant_${id}" autocomplete="off" ${required ? "required" : ""}>
            <option value="">Selecciona una opción</option>
            ${options.map(([optionValue, optionLabel]) => `
              <option value="${String(optionValue).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")}" ${String(value) === String(optionValue) ? "selected" : ""}>
                ${optionLabel}
              </option>
            `).join("")}
          </select>
        </div>
      `;
    }

    if (type === "currency") {
      const formatted = safeValue && parseCOP(value)
        ? new Intl.NumberFormat("es-CO").format(parseCOP(value))
        : "";

      return `
        <div class="field">
          <label for="applicant_${id}">${label}${requiredMark}</label>
          <div class="currency-input">
            <span class="currency-symbol">$</span>
            <input id="applicant_${id}" type="text" inputmode="numeric" autocomplete="off" value="${formatted}" ${required ? "required" : ""}>
          </div>
        </div>
      `;
    }

    return `
      <div class="field">
        <label for="applicant_${id}">${label}${requiredMark}</label>
        <input id="applicant_${id}" type="${type}" autocomplete="off" value="${safeValue}" ${required ? "required" : ""}>
      </div>
    `;
  }

  function renderApplicantData() {
    flow = "applicant-data";
    setInfoVisibility(false);
    updateProgress(4);

    const employmentLabels = {
      employee: "Empleado",
      independent: "Independiente",
      pensioner: "Pensionado",
      rentier: "Rentista",
      farmer: "Agricultor",
      transporter: "Transportador",
      partner: "Socio",
      student_household: "Estudiante / hogar"
    };

    applicantData.correo = participantEmail || applicantData.correo;
    applicantData.ocupacion =
      applicantData.ocupacion ||
      employmentLabels[answers.employment] ||
      "";
    applicantData.tiempoActividad =
      applicantData.tiempoActividad ||
      answers.activity_months_label ||
      "";
    applicantData.salario =
      applicantData.salario ||
      answers.monthly_income ||
      "";

    screen.innerHTML = `
      <div class="question applicant-form">
        ${renderFlowSummary()}

        <span class="eyebrow">DATOS DE LA SOLICITUD</span>
        <h2>Completemos tus datos</h2>
        <p>Esta información nos permite preparar correctamente el documento de solicitud.</p>

        ${APPLICANT_FORM_SECTIONS.map(section => `
          <div class="applicant-section">
            <h3>${section.title}</h3>
            ${section.fields.map(field => applicantFieldHtml(field[0], field[1], field[2], field[3] || [])).join("")}
          </div>
        `).join("")}
      </div>
    `;

    // Al abrir el formulario largo, siempre comenzamos desde la parte superior.
    // Esto evita que el navegador conserve la posición de scroll del paso anterior.
    requestAnimationFrame(() => {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto"
      });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });

    APPLICANT_FORM_SECTIONS.forEach(section => {
      section.fields.forEach(([id, , type]) => {
        const input = document.getElementById(`applicant_${id}`);
        if (!input) return;

        const inputEvent = type === "select" ? "change" : "input";

        input.addEventListener(inputEvent, () => {
          if (type === "currency") {
            const digits = input.value.replace(/\D/g, "");
            const numericValue = Number(digits) || 0;

            input.value = digits
              ? new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(numericValue)
              : "";

            applicantData[id] = numericValue;
            return;
          }

          if (type === "number" || type === "tel") {
            input.value = input.value.replace(/\D/g, "");
          }

          applicantData[id] = input.value;
        });

        if (type === "currency") {
          formatInputCurrency(input);
          applicantData[id] = parseCOP(input.value);
        }
      });
    });

    updateButtons();
  }

  function captureApplicantData() {
    APPLICANT_FORM_SECTIONS.forEach(section => {
      section.fields.forEach(([id, , type]) => {
        const input = document.getElementById(`applicant_${id}`);
        if (!input) return;
        applicantData[id] = type === "currency"
          ? parseCOP(input.value)
          : input.value.trim();
      });
    });

    if (!applicantData.correo) {
      applicantData.correo = participantEmail;
    }

    return true;
  }

  const MAX_PAYMENT_INCOME_PERCENTAGE = 0.30;

  function calculateMonthlyPaymentForTerm(term) {
    const amount = Number(simulation.financedAmount) || 0;
    const months = Number(term) || 0;
    const rate = Number(MONTHLY_RATE_NMV) || 0;
    if (!amount || !months) return 0;
    if (!rate) return amount / months;
    return amount * (rate * Math.pow(1 + rate, months)) / (Math.pow(1 + rate, months) - 1);
  }

  function getFinancialCapacityResult() {
    const salary = parseCOP(applicantData.salario) || 0;
    const otherIncome = parseCOP(applicantData.otrosIngresos) || 0;
    const totalMonthlyIncome = salary + otherIncome;
    if (totalMonthlyIncome < MIN_TOTAL_MONTHLY_INCOME) return { valid:false, type:"minimum-income", totalMonthlyIncome };
    const currentTerm = Number(simulation.term) || 0;
    const currentPayment = calculateMonthlyPaymentForTerm(currentTerm);
    const maxAllowedPayment = totalMonthlyIncome * MAX_PAYMENT_INCOME_PERCENTAGE;
    if (currentPayment <= maxAllowedPayment) return { valid:true, totalMonthlyIncome, currentPayment, maxAllowedPayment };
    const availableTerms = getAvailableTermOptions().filter(term => Number(term) >= currentTerm);
    const recommendedTerm = availableTerms.find(term => calculateMonthlyPaymentForTerm(term) <= maxAllowedPayment);
    return { valid:false, type:"payment-capacity", totalMonthlyIncome, currentPayment, maxAllowedPayment, recommendedTerm: recommendedTerm || null };
  }

  function validateFinancialCapacity() {
    const result = getFinancialCapacityResult();
    if (result.valid) return true;
    if (result.type === "minimum-income") { showInsufficientIncomeModal(); return false; }
    if (result.type === "payment-capacity") { showPaymentCapacityModal(result.recommendedTerm); return false; }
    return false;
  }

  function validateApplicantData() {
    captureApplicantData();

    const requiredLabels = {};
    APPLICANT_FORM_SECTIONS.forEach(section => {
      section.fields.forEach(([id, label]) => {
        if (isApplicantFieldRequired(id)) {
          requiredLabels[id] = label;
        }
      });
    });

    for (const [id, label] of Object.entries(requiredLabels)) {
      const value = applicantData[id];
      const empty = value === null || value === undefined || String(value).trim() === "" || (typeof value === "number" && value <= 0);

      if (empty) {
        showValidation(`Completa el campo obligatorio: ${label}.`);
        document.getElementById(`applicant_${id}`)?.focus();
        return false;
      }
    }

    return true;
  }

  /* =======================================================
     FINALIZAR PRECALIFICACIÓN
  ======================================================= */

  async function finishQualification() {

    /*
      Primero guardamos el participante
      y esperamos el INSERT de Supabase.
    */

    try {

      await saveSandboxParticipant();

    }

    catch (error) {

      console.error(
        "Error guardando participante:",
        error
      );
        alert(
    "No fue posible guardar tu solicitud. Intenta nuevamente."
  );

  return;

    }


    try {

      const response =
        await fetch(
          `${SUPABASE_URL}/functions/v1/procesar-solicitud`,
          {
            method: "POST",

            headers: {

              "Content-Type":
                "application/json",

              apikey:
                SUPABASE_PUBLISHABLE_KEY,

              Authorization:
                `Bearer ${SUPABASE_PUBLISHABLE_KEY}`

            },

            body:
              JSON.stringify(
                {
                  participant_id:
                    participantId,
                  force_family_income: familyIncomeFlowRequested
                }
              )

          }
        );


      const result =
        await response.json();


      if (!response.ok) {
        console.error("Error procesando solicitud:", result);
        if (result.code === "MINIMUM_TOTAL_INCOME_NOT_MET") { showInsufficientIncomeModal(); return; }
        if (result.code === "PAYMENT_CAPACITY_NOT_MET") { showPaymentCapacityModal(result.recommended_term || null); return; }
        alert("No fue posible procesar la solicitud.");
        return;
      }


      /*
        La decisión oficial viene
        de la Edge Function.
      */

      qualificationResult =
        result;


      logSandboxEvent(
        "resultado",
        "completó - " +
          qualificationResult.status
      );


      saveSandboxResult();


      /*
        SIEMPRE mostramos primero
        la pantalla de resultado.

        El codeudor ya NO se abre
        automáticamente.
      */

      renderFinalResult();

    }


    catch (error) {

      console.error(
        "Error conectando con procesar-solicitud:",
        error
      );


      alert(
        "No fue posible conectar con el servidor."
      );

    }

  }


  /* =======================================================
     RESULTADO FINAL
  ======================================================= */

  function renderFinalResult() {

    flow =
      "final-result";

    setInfoVisibility(false);

    updateProgress(5, 5);

    const result = qualificationResult;

    if (!result) {
      resetFlow();
      return;
    }

    let title = "";
    let subtitle = "";
    let cardContent = "";
    let followup = "";

    if (result.status === "red") {
      title = "Evaluemos otra alternativa para ti";
      subtitle = "Tu perfil actual no cumple con las condiciones de crédito";
      cardContent = `
        <p>
          Identificamos compromisos financieros pendientes que impiden la aprobación inmediata en este momento.
        </p>
        <p>
          Una excelente opción es realizar la solicitud a través de un familiar cercano con ingresos e historial al día. Nosotros nos encargamos de guiar todo el proceso.
        </p>
      `;
      followup = `
        <p>
          Si quieres, puedes enviarle el formulario a ese familiar y continuar con su apoyo.
        </p>
      `;
    }

    if (result.status === "yellow") {
      title = "Sigamos adelante juntos";
      subtitle = "Tu perfil puede continuar con el apoyo de un familiar";
      cardContent = `
        <p>
          Tu solicitud necesita un poco de apoyo adicional para poder continuar.
        </p>
        <p>
          Puedes avanzar con un familiar cercano que tenga ingresos e historial al día. Te acompañaremos durante el proceso para que sea sencillo.
        </p>
      `;
      followup = `
        <p>
          En el siguiente paso te pediremos los datos de la persona que te acompañará como segundo firmante.
        </p>
      `;
    }

    if (result.status === "green") {
      title = "¡Vamos por buen camino!";
      subtitle = "Tu perfil cumple con las condiciones iniciales";
      cardContent = `
        <p>
          Tenemos buenas noticias: tu perfil cumple con las condiciones iniciales para continuar.
        </p>
        <p>
          Ahora podemos avanzar con el documento de firma. Te acompañaremos en los siguientes pasos.
        </p>
      `;
      followup = `
        <p>
          Cuando estés listo, continúa para avanzar con la firma.
        </p>
      `;
    }

    screen.innerHTML = `
      <div class="final-result">

        <div class="final-thanks">
          <h2>Gracias por confiar en Arrankar</h2>
          <p>${subtitle}</p>
        </div>

        <span class="eyebrow">RESULTADO</span>

        <h2>${title}</h2>

        <div class="result ${result.status}">
          ${cardContent}
        </div>

        <div class="result-followup">
          ${followup}
        </div>

      </div>
    `;

    updateButtons();
  }

  /* =======================================================
     CODEUDOR
  ======================================================= */

  function renderCodeudor() {

    flow =
      "codeudor";


    setInfoVisibility(
      false
    );


    /*
      Mantenemos la etapa Resultado
      visualmente porque el codeudor
      pertenece a la continuación
      del resultado amarillo.
    */

    updateProgress(
      5,
      4
    );


    screen.innerHTML = `

      <div class="question">
        ${renderFlowSummary()}

        <span class="eyebrow">
          INFORMACIÓN DEL CODEUDOR
        </span>


        <h2>
          Datos del codeudor
        </h2>


        <p>

          Para continuar con tu solicitud,
          necesitamos la información de la persona
          que te acompañará como codeudor.

        </p>

        <div class="codeudor-family-notice">
          <strong>Importante:</strong>
          El codeudor debe ser tu padre, madre, hijo(a), hermano(a) y/o cónyuge, y debe vivir
          contigo en la misma vivienda. Esta convivencia deberá poder demostrarse
          durante el proceso.
        </div>

        <div class="field codeudor-household-confirmation">
          <label for="codeudorSameHousehold">
            <input
              id="codeudorSameHousehold"
              type="checkbox"
              ${codeudor.sameHousehold ? "checked" : ""}
              required
            >
            Declaro que el codeudor vive conmigo en la misma vivienda.
          </label>
        </div>


        <div class="field">

          <label for="codeudorName">
            Nombres y apellidos
          </label>


          <input
            id="codeudorName"
            type="text"
            autocomplete="name"
            placeholder="Nombres y apellidos"
            value="${codeudor.name}"
          >

        </div>


        <div class="field">

          <label for="codeudorRelationship">
            Parentesco con el solicitante
          </label>

          <select
            id="codeudorRelationship"
          >

            <option value="">
              Selecciona una opción
            </option>

            <option value="padre" ${
              codeudor.relationship === "padre"
                ? "selected"
                : ""
            }>
              Padre
            </option>

            <option value="madre" ${
              codeudor.relationship === "madre"
                ? "selected"
                : ""
            }>
              Madre
            </option>

            <option value="hermano" ${
              codeudor.relationship === "hermano"
                ? "selected"
                : ""
            }>
              Hermano(a)
            </option>

            <option value="hijo" ${
              codeudor.relationship === "hijo"
                ? "selected"
                : ""
            }>
              Hijo(a)
            </option>

            <option value="conyuge" ${
  codeudor.relationship === "conyuge"
    ? "selected"
    : ""
}>
  Cónyuge
</option>

          </select>

        </div>


        <div class="field">

          <label for="codeudorDocumentType">
            Tipo de documento
          </label>


          <select
            id="codeudorDocumentType"
          >

            <option value="">
              Selecciona una opción
            </option>

            <option
              value="CC"
              ${
                codeudor.documentType ===
                "CC"
                  ? "selected"
                  : ""
              }
            >
              Cédula de ciudadanía
            </option>

            <option
              value="CE"
              ${
                codeudor.documentType ===
                "CE"
                  ? "selected"
                  : ""
              }
            >
              Cédula de extranjería
            </option>

            <option
              value="PPT"
              ${
                codeudor.documentType ===
                "PPT"
                  ? "selected"
                  : ""
              }
            >
              Permiso por Protección Temporal
            </option>

            <option
              value="passport"
              ${
                codeudor.documentType ===
                "passport"
                  ? "selected"
                  : ""
              }
            >
              Pasaporte
            </option>

          </select>

        </div>


        <div class="field">

          <label for="codeudorDocumentNumber">
            Número de documento
          </label>


          <input
            id="codeudorDocumentNumber"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            placeholder="Número de documento"
            value="${codeudor.documentNumber}"
          >

        </div>


        <div class="field">

          <label for="codeudorPhone">
            Celular
          </label>


          <input
            id="codeudorPhone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            placeholder="Número de celular"
            value="${codeudor.phone}"
          >

        </div>


        <div class="field">

          <label for="codeudorEmail">
            Correo electrónico
          </label>


          <input
            id="codeudorEmail"
            type="email"
            autocomplete="email"
            placeholder="Correo electrónico"
            value="${codeudor.email}"
          >

        </div>


        <div class="field">

          <label for="codeudorEmployment">
            Actividad u ocupación
          </label>


          <select
            id="codeudorEmployment"
          >

            <option value="">
              Selecciona una opción
            </option>


            <option
              value="employee"
              ${
                codeudor.employment ===
                "employee"
                  ? "selected"
                  : ""
              }
            >
              Empleado
            </option>


            <option
              value="pensioner"
              ${
                codeudor.employment ===
                "pensioner"
                  ? "selected"
                  : ""
              }
            >
              Pensionado
            </option>


            <option
              value="independent"
              ${
                codeudor.employment ===
                "independent"
                  ? "selected"
                  : ""
              }
            >
              Independiente
            </option>


            <option
              value="rentier"
              ${
                codeudor.employment ===
                "rentier"
                  ? "selected"
                  : ""
              }
            >
              Rentista
            </option>


            <option
              value="farmer"
              ${
                codeudor.employment ===
                "farmer"
                  ? "selected"
                  : ""
              }
            >
              Agricultor
            </option>


            <option
              value="transporter"
              ${
                codeudor.employment ===
                "transporter"
                  ? "selected"
                  : ""
              }
            >
              Transportador
            </option>


            <option
              value="partner"
              ${
                codeudor.employment ===
                "partner"
                  ? "selected"
                  : ""
              }
            >
              Socio
            </option>

          </select>

        </div>

      </div>

    `;


    updateButtons();

  }


  /* =======================================================
     VALIDAR CODEUDOR
  ======================================================= */

  function validateCodeudor() {

    const name =
      document.getElementById(
        "codeudorName"
      )?.value.trim() || "";


    const relationship =
      document.getElementById(
        "codeudorRelationship"
      )?.value || "";


    const documentType =
      document.getElementById(
        "codeudorDocumentType"
      )?.value || "";


    const documentNumber =
      document.getElementById(
        "codeudorDocumentNumber"
      )?.value.trim() || "";


    const phone =
      document.getElementById(
        "codeudorPhone"
      )?.value.trim() || "";


    const email =
      document.getElementById(
        "codeudorEmail"
      )?.value.trim() || "";


    const employment =
      document.getElementById(
        "codeudorEmployment"
      )?.value || "";

    const sameHousehold =
      document.getElementById(
        "codeudorSameHousehold"
      )?.checked === true;


    if (!name) {

      showValidation(
        "Ingresa los nombres y apellidos del codeudor."
      );

      return false;

    }


    if (!relationship) {

      showValidation(
        "Selecciona el parentesco del codeudor con el solicitante."
      );

      return false;

    }

    if (!["padre", "madre", "hermano", "hijo"].includes(relationship)) {
      showValidation(
        "El codeudor debe ser tu padre, madre, hijo(a) o hermano(a)."
      );
      return false;
    }

    if (!sameHousehold) {
      showValidation(
        "Debes confirmar que el codeudor vive contigo en la misma vivienda."
      );
      document.getElementById("codeudorSameHousehold")?.focus();
      return false;
    }


    if (!documentType) {

      showValidation(
        "Selecciona el tipo de documento del codeudor."
      );

      return false;

    }


    if (!documentNumber) {

      showValidation(
        "Ingresa el número de documento del codeudor."
      );

      return false;

    }


    if (!phone) {

      showValidation(
        "Ingresa el celular del codeudor."
      );

      return false;

    }


    if (!email) {

      showValidation(
        "Ingresa el correo electrónico del codeudor."
      );

      return false;

    }


    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
      )
    ) {

      showValidation(
        "Ingresa un correo electrónico válido para el codeudor."
      );

      return false;

    }


    if (!employment) {

      showValidation(
        "Selecciona la actividad u ocupación del codeudor."
      );

      return false;

    }


    codeudor = {

      name,

      documentType,

      documentNumber,

      phone,

      email,

      employment,

      relationship,

      sameHousehold

    };


    return true;

  }

  async function saveCodeudorData() {
  const codeudorData = {
    participant_id: participantId,
    nombres_apellidos: document.getElementById("codeudorName").value,
    correo: document.getElementById("codeudorEmail").value,
    celular: document.getElementById("codeudorPhone").value,
    empleo: document.getElementById("codeudorEmployment").value
  };

  const { error } = await supabaseClient
    .from("codeudores")
    .insert([codeudorData]);

  if (error) {
    console.error("Error guardando codeudor:", error);
    alert("No fue posible guardar el codeudor.");
    return;
  }

  // Una vez guardado, ahora sí llamamos a la Edge Function
  await createZapSignDocument();
}


function renderCodeudorForm() {
  flow = "codeudor";
  screen.innerHTML = `
    <h2>Información del Codeudor</h2>
    <input id="codeudorName" placeholder="Nombre completo" />
    <input id="codeudorEmail" type="email" placeholder="Correo electrónico" />
    <input id="codeudorPhone" placeholder="Teléfono" />
    <input id="codeudorEmployment" placeholder="Ocupación" />
    <button id="saveCodeudorBtn">Guardar y continuar →</button>
  `;

  document.getElementById("saveCodeudorBtn").onclick = saveCodeudorData;
}



  /* =======================================================
     GUARDAR CODEUDOR - SANDBOX
  ======================================================= */

async function saveCodeudorSandbox() {
  const fecha = new Date().toISOString();

  const codeudorData = {
    participant_id: participantId,
    nombres_apellidos: codeudor.name,
    tipo_documento: codeudor.documentType,
    numero_documento: codeudor.documentNumber,
    celular: codeudor.phone,
    correo: codeudor.email,
    actividad_ocupacion: codeudor.employment,
    parentesco: codeudor.relationship,
    convive_mismo_hogar: codeudor.sameHousehold,
    updated_at: fecha
  };

  try {
    const { data: existingCodeudor, error: selectError } =
      await supabaseClient
        .from("codeudores")
        .select("id")
        .eq("participant_id", participantId)
        .maybeSingle();

    if (selectError) {
      console.error("Error buscando codeudor existente:", selectError);
      return false;
    }

    if (existingCodeudor) {
      const { error: updateError } =
        await supabaseClient
          .from("codeudores")
          .update(codeudorData)
          .eq("id", existingCodeudor.id);

      if (updateError) {
        console.error("Error actualizando codeudor:", updateError);
        return false;
      }
    } else {
      const { error: insertError } =
        await supabaseClient
          .from("codeudores")
          .insert([{ ...codeudorData, created_at: fecha }]);

      if (insertError) {
        console.error("Error insertando codeudor:", insertError);
        return false;
      }
    }

    logSandboxEvent("codeudor", "completó información del codeudor");
    return true;

  } catch (error) {
    console.error("Error conectando con Supabase:", error);
    return false;
  }
}



  /* =======================================================
     PREPARAR FIRMA
  ======================================================= */

async function continueToSignature() {

  clearValidation();

  logSandboxEvent(
    "firma",
    "solicitó continuar con firma"
  );

  const signUrl =
    qualificationResult?.zapsign_sign_url;

  if (signUrl) {

    window.location.href =
      signUrl;

    return;
  }

  alert(
    "No encontramos el enlace de firma. Intenta nuevamente."
  );
}


  /* =======================================================
     PANTALLA PREVIA A FIRMA
  ======================================================= */

  function renderSignaturePending() {

    flow =
      "signature";


    setInfoVisibility(
      false
    );


    updateProgress(
      5,
      5
    );


    const isYellow =
      qualificationResult?.status ===
      "yellow";


    screen.innerHTML = `

      <div class="final-result">

        <span class="eyebrow">
          FIRMA
        </span>


        <h2>
          Tu solicitud está lista para continuar
        </h2>


        <div class="result green">

          <p>

            ${
              isYellow

                ? "Hemos recibido la información del codeudor. El siguiente paso será generar el documento correspondiente para la firma."

                : "Tu solicitud puede continuar al proceso de firma."
            }

          </p>

        </div>


        <div class="result-followup">

          <p>

            En la siguiente etapa se generará
            el documento correspondiente para
            que puedas revisarlo y firmarlo.

          </p>

        </div>

      </div>

    `;


    updateButtons();

  }


  /* =======================================================
     SIGUIENTE
  ======================================================= */

  async function next() {

    clearValidation();


    /*
      En el resultado RED, el botón principal
      cambia de función: comparte el enlace
      del formulario en lugar de iniciar otra solicitud.
    */

    if (
      flow === "final-result" &&
      qualificationResult?.status === "red"
    ) {

      shareApplicationForm();

      return;

    }


    /* =====================================================
       BIENVENIDA
    ===================================================== */

    if (
  flow === "welcome"
) {

  const emailInput =
    document.getElementById(
      "participantEmail"
    );

  const privacyConsent =
    document.getElementById(
      "privacyConsent"
    );

  if (!emailInput || !privacyConsent) {
    return;
  }

  const email =
    emailInput.value.trim();

  if (!email) {
    showValidation(
      "Ingresa tu correo electrónico para continuar."
    );
    return;
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email
    )
  ) {
    showValidation(
      "Ingresa un correo electrónico válido."
    );
    return;
  }

  if (!privacyConsent.checked) {
    showValidation(
      "Debes aceptar la Política de Tratamiento de Datos Personales para continuar."
    );
    return;
  }

  privacyAccepted = true;
privacyAcceptedAt = new Date().toISOString();

  participantEmail =
    email;

  applicantData.correo =
    email;

  simulationStep =
    0;

  logSandboxEvent(
    "bienvenida",
    "inició"
  );

  flow =
    "simulation";

  renderSimulation();

  return;
}



    /* =====================================================
       SIMULACIÓN
    ===================================================== */

    if (
      flow === "simulation"
    ) {

      if (
        !validateSimulationStep()
      ) {

        return;

      }


      if (
        simulationStep <
        getLastSimulationStep()
      ) {

        logSandboxEvent(
          "formulario",
          "completó paso " +
            (
              simulationStep + 1
            )
        );


        simulationStep++;


        renderSimulation();


        return;

      }


      calculateSimulation();


      logSandboxEvent(
        "formulario",
        "completó formulario"
      );


      renderSimulationResult();


      return;

    }


    /* =====================================================
       RESULTADO SIMULACIÓN
    ===================================================== */

    if (
      flow ===
      "simulation-result"
    ) {

      logSandboxEvent(
        "resultado_formulario",
        "continuó a precalificación"
      );


      if (Object.keys(answers || {}).length > 0) {
        renderApplicantData();
        return;
      }

      qualificationStep = 0;
      answers = {};
      renderQualification();
      return;

    }


    /* =====================================================
       PRECALIFICACIÓN
    ===================================================== */

    if (
      flow ===
      "qualification"
    ) {

      if (
        !validateQualificationStep()
      ) {

        return;

      }


      const currentQuestion =
        QUESTIONS[
          qualificationStep
        ];


      if (
        currentQuestion
      ) {

        logSandboxEvent(
          "precalificación",
          "respondió: " +
            currentQuestion.id
        );

      }


      if (
        qualificationStep <
        QUESTIONS.length - 1
      ) {

        qualificationStep++;

        renderQualification();

        return;

      }

      /*
        Si la respuesta de historial indica mora actual,
        la regla RED no requiere datos adicionales del solicitante
        porque no se ejecuta ninguna plantilla ZapSign.
      */
      if (answers.credit_history === "current_arrears") {
        await finishQualification();
        return;
      }

      renderApplicantData();

      return;

    }


    /* =====================================================
       DATOS COMPLETOS DEL SOLICITANTE
    ===================================================== */

    if (flow === "applicant-data") {
      if (!validateApplicantData()) {
        return;
      }

      if (!validateFinancialCapacity()) {
        return;
      }

      const currentEmail = String(applicantData.correo || "").trim().toLowerCase();
      if (emailVerifiedFor === currentEmail) {
        await finishQualification();
        return;
      }

      await sendApplicantEmailCode();
      return;
    }

    if (flow === "email-verification") {
      await verifyApplicantEmailCode();
      return;
    }

    /* =====================================================
       RESULTADO FINAL
    ===================================================== */

    if (
      flow ===
      "final-result"
    ) {

      /* -----------------------------------------------
         ROJO
      ------------------------------------------------ */

      if (
        qualificationResult?.status ===
        "red"
      ) {

        resetFlow();

        return;

      }


      /* -----------------------------------------------
         AMARILLO
      ------------------------------------------------ */

      if (
        qualificationResult?.status ===
          "yellow" &&
        qualificationResult?.codeudor_required
      ) {

        renderCodeudor();

        return;

      }


      /* -----------------------------------------------
         VERDE
      ------------------------------------------------ */

      if (
        qualificationResult?.status ===
        "green"
      ) {

        continueToSignature();

        return;

      }

    }


    /* =====================================================
       CODEUDOR
    ===================================================== */

if (flow === "codeudor") {
  if (!validateCodeudor()) {
    return;
  }

  const saved = await saveCodeudorSandbox();

  if (!saved) {
    alert("No fue posible guardar la información del codeudor. Intenta nuevamente.");
    return;
  }

  // Espera un pequeño delay para asegurar que el insert se confirme
  await new Promise(resolve => setTimeout(resolve, 500));

  // Ahora sí llama a la Edge Function
  await createZapSignDocument();
  return;
}



    /* =====================================================
       FIRMA
    ===================================================== */

    if (
      flow ===
      "signature"
    ) {

      resetFlow();

      return;

    }

  }


  /* =======================================================
     VOLVER
  ======================================================= */

  function back() {

    clearValidation();


    /* ---------------------------------------------------
       WELCOME
    --------------------------------------------------- */

    if (
      flow ===
      "welcome"
    ) {

      return;

    }


    /* ---------------------------------------------------
       SIMULACIÓN
    --------------------------------------------------- */

    if (
      flow ===
      "simulation"
    ) {

      if (
        simulationStep ===
        0
      ) {

        renderWelcome();

        return;

      }


      simulationStep--;


      renderSimulation();


      return;

    }


    /* ---------------------------------------------------
       RESULTADO SIMULACIÓN
    --------------------------------------------------- */

    if (flow === "simulation-result") {
      if (Object.keys(answers || {}).length > 0) {
        renderApplicantData();
        return;
      }
      simulationStep = 5;
      renderSimulation();
      return;
    }


    /* ---------------------------------------------------
       PRECALIFICACIÓN
    --------------------------------------------------- */

    if (
      flow ===
      "qualification"
    ) {

      if (
        qualificationStep ===
        0
      ) {

        renderSimulationResult();

        return;

      }


      qualificationStep--;


      renderQualification();


      return;

    }


    /* ---------------------------------------------------
       VERIFICACIÓN DE CORREO
    --------------------------------------------------- */

    if (flow === "email-verification") {
      renderApplicantData();
      return;
    }

    /* ---------------------------------------------------
       DATOS COMPLETOS DEL SOLICITANTE
    --------------------------------------------------- */

    if (flow === "applicant-data") {
      renderQualification();
      return;
    }


    /* ---------------------------------------------------
   RESULTADO FINAL
--------------------------------------------------- */

if (
  flow ===
  "final-result"
) {

  if (qualificationResult?.status === "red") {
    resetFlow();
    return;
  }

  return;

}


    /* ---------------------------------------------------
       CODEUDOR
    --------------------------------------------------- */

    if (
      flow ===
      "codeudor"
    ) {

      renderFinalResult();


      return;

    }


    /* ---------------------------------------------------
       FIRMA
    --------------------------------------------------- */

    if (
      flow ===
      "signature"
    ) {

      /*
        Si venimos de amarillo,
        regresamos al codeudor.

        Si venimos de verde,
        regresamos al resultado.
      */

      if (
        qualificationResult?.status ===
        "yellow"
      ) {

        renderCodeudor();

        return;

      }


      renderFinalResult();

      return;

    }

  }


  /* =======================================================
     REINICIAR TODO
  ======================================================= */

  function resetFlow() {

    clearSavedDraft();

    flow =
      "welcome";


    simulationStep =
      0;


    qualificationStep =
      0;


    answers =
      {};


    applicantData = {
      nombreCompleto: "", tipoDocumento: "", numeroDocumento: "",
      fechaExpedicion: "", genero: "", fechaNacimiento: "",
      lugarNacimiento: "", nacionalidad: "", estadoCivil: "",
      celular: "", correo: "", direccion: "", tipoVivienda: "",
      ciudad: "", departamento: "", personasCargo: "", nivelEstudios: "",
      ocupacion: "", tipoContrato: "", empresa: "", nitEmpresa: "",
      actividadEmpresa: "", ciudadEmpresa: "", telefonoEmpresa: "", cargo: "",
      tiempoActividad: "", salario: "", otrosIngresos: "",
      descripcionOtrosIngresos: "", gastosFinancieros: "", gastosPersonales: "",
      totalActivos: "", totalPasivos: "", declaraRenta: "",
      operacionesMonedaExtranjera: "", poseeBienRaiz: "", tipoBienRaiz: "",
      ciudadBien: "", valorBien: "", poseeVehiculo: "", tipoServicio: "",
      tipoVehiculoActual: "", placa: "", modelo: "", valorComercial: "",
      referenciaPersonal: "", telefonoReferenciaPersonal: "",
      referenciaComercial: "", nitReferenciaComercial: "",
      telefonoReferenciaComercial: ""
    };


    participantEmail =
      "";
    emailVerifiedFor = "";
    emailOtpBusy = false;
    privacyAccepted = false;
    privacyAcceptedAt = "";


    qualificationResult =
      null;

    familyIncomeFlowRequested = false;


    codeudor = {

      name: "",

      documentType: "",

      documentNumber: "",

      phone: "",

      email: "",

      employment: "",

      relationship: "",

      sameHousehold: false

    };


    initializeSandboxSession();


    simulation = {

      vehicleType: "",

      vehicleCondition: "",

      vehicleYear: "",

      vehicleValue: 0,

      downPayment: 0,

      term: 0,

      financedAmount: 0,

      monthlyPayment: 0

    };


    renderWelcome();


    window.scrollTo({

      top: 0,

      behavior: "smooth"

    });

  }


  /* =======================================================
     EVENTOS PRINCIPALES
  ======================================================= */

  nextBtn.addEventListener(
    "click",
    next
  );


  backBtn.addEventListener(
    "click",
    back
  );

  // Guarda cada cambio de los campos sin esperar a que el usuario avance.
  document.addEventListener("input", event => {
    if (screen.contains(event.target)) persistDraft();
  });

  document.addEventListener("change", event => {
    if (screen.contains(event.target)) persistDraft();
  });


  /* =======================================================
     MODAL PRIVACIDAD
  ======================================================= */

  function openPrivacyPolicy() {

    const privacyModal =
      document.getElementById(
        "privacyModal"
      );


    if (!privacyModal) {
      return;
    }


    privacyModal.classList.add(
      "is-open"
    );


    privacyModal.setAttribute(
      "aria-hidden",
      "false"
    );


    document.body.style.overflow =
      "hidden";

  }


function closePrivacyPolicy() {

  const privacyModal =
    document.getElementById(
      "privacyModal"
    );

  const openPrivacyModal =
    document.getElementById(
      "openPrivacyModal"
    );


  if (!privacyModal) {
    return;
  }


  privacyModal.classList.remove(
    "is-open"
  );


  privacyModal.setAttribute(
    "aria-hidden",
    "true"
  );


  if (openPrivacyModal) {
    openPrivacyModal.focus();
  }


  document.body.style.overflow =
    "";

}


  /* =======================================================
     EVENTOS MODAL
  ======================================================= */

  document.addEventListener(
    "click",
    event => {

      if (
        event.target.closest(
          "#openPrivacyModal"
        )
      ) {

        openPrivacyPolicy();

        return;

      }


      if (
        event.target.closest(
          "#closePrivacyModal"
        ) ||
        event.target.closest(
          "#closePrivacyModalButton"
        ) ||
        event.target.closest(
          "#privacyModalOverlay"
        )
      ) {

        closePrivacyPolicy();

      }

    }
  );


  document.addEventListener(
    "keydown",
    event => {

      if (
        event.key !==
        "Escape"
      ) {

        return;

      }


      const privacyModal =
        document.getElementById(
          "privacyModal"
        );


      if (
        privacyModal &&
        privacyModal.classList.contains(
          "is-open"
        )
      ) {

        closePrivacyPolicy();

      }

    }
  );


  /* =======================================================
     REGRESO DESDE ZAPSIGN DESPUÉS DE LA FIRMA
  ======================================================= */

  function renderSignedThankYou(status) {

    clearSavedDraft();

    flow =
      "signed-thank-you";

    setInfoVisibility(false);

    updateProgress(5, 5);

    backBtn.hidden = true;
    nextBtn.hidden = true;

    const isYellow =
      status === "yellow";

    const title = isYellow
      ? "¡Gracias por completar tu solicitud!"
      : "¡Gracias por completar tu solicitud!";

    const subtitle = isYellow
      ? "Tu firma fue recibida correctamente."
      : "Tu firma fue recibida correctamente.";

    const message = isYellow
      ? "Tu parte del proceso ya está lista. Ahora queda pendiente la firma del segundo firmante para continuar con la solicitud."
      : "Tu solicitud y tu firma fueron recibidas correctamente. El proceso continuará con la revisión correspondiente.";

    screen.innerHTML = `
      <div class="final-result signed-thank-you">

        <div class="final-thanks">
          <h2>${title}</h2>
          <p>${subtitle}</p>
        </div>

        <span class="eyebrow">PROCESO COMPLETADO</span>

        <h2>${
          isYellow
            ? "Tu solicitud sigue en proceso"
            : "Tu solicitud fue enviada correctamente"
        }</h2>

        <div class="result ${isYellow ? "yellow" : "green"}">
          <p>${message}</p>
        </div>

        <div class="result-followup">
          <p>
            En las próximas 24 a 48 horas ya tendras respuesta a tu solicitud!
          </p>
          <p>
            Gracias por confiar en Arrankar.
          </p>

          <button
            type="button"
            class="whatsapp-completion-button"
            id="whatsappCompletionButton"
          >
            Continuar por WhatsApp
          </button>
        </div>

      </div>
    `;

    const whatsappButton =
      document.getElementById("whatsappCompletionButton");

    if (whatsappButton) {
      whatsappButton.addEventListener("click", () => {
        const whatsappNumber =
          "573124585172";

        const whatsappMessage =
          "Acabo de diligenciar el formulario 📃✍🏼🔏 de solicitud de crédito en Arrankar. Quedo atento(a) a la revisión y a cualquier información adicional que necesiten. ¡Muchas gracias!";

        const whatsappUrl =
          `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

        window.location.href = whatsappUrl;
      });
    }

    // Evita que al recargar se vuelva a mostrar la pantalla de firma completada.
    try {
      const cleanUrl =
        window.location.origin +
        window.location.pathname;

      window.history.replaceState(
        {},
        document.title,
        cleanUrl
      );
    } catch (error) {
      console.warn(
        "No fue posible limpiar los parámetros de retorno de ZapSign:",
        error
      );
    }
  }


  function handleZapSignReturn() {

    // ZapSign normalmente devuelve los parámetros por query string.
    // También revisamos el hash como respaldo para evitar que una variante
    // de navegación del navegador impida mostrar la pantalla final.
    const searchParams =
      new URLSearchParams(
        window.location.search
      );

    let firma =
      searchParams.get("firma");

    let resultado =
      searchParams.get("resultado");

    if (!firma && window.location.hash) {
      const hashValue =
        window.location.hash.replace(/^#/, "");

      const hashParams =
        new URLSearchParams(hashValue);

      firma =
        hashParams.get("firma");

      resultado =
        hashParams.get("resultado");
    }

    if (
      firma !== "finalizada" ||
      (resultado !== "green" &&
        resultado !== "yellow")
    ) {
      return false;
    }

    renderSignedThankYou(
      resultado
    );

    return true;
  }


  /* =======================================================
     INICIO
  ======================================================= */

  if (!handleZapSignReturn()) {
    const restored = restoreSavedDraft();
    if (!restored) renderWelcome();
  }

});