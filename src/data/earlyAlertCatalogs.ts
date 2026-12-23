import { EarlyAlertDecision, SkillBankItem } from '../types/education';

export const LOGROS_CATALOG: string[] = [
  'Mejora significativa en el rendimiento académico.',
  'Cumple con las actividades del plan de refuerzo pedagógico.',
  'Demuestra mayor participación y compromiso en clase.',
  'Aplica las estrategias de aprendizaje sugeridas.',
  'Muestra avances en la comprensión lectora y en la resolución de actividades.',
  'Incrementa su autonomía y responsabilidad en el aprendizaje.',
  'Supera dificultades previas identificadas.',
  'Evidencia mayor seguridad al expresar ideas y al presentar trabajos o soluciones.',
  'Mejora su asistencia y puntualidad.',
  'Refuerza hábitos de estudio y organización personal.',
];

export const DIFICULTADES_CATALOG: string[] = [
  'Presenta bajo nivel de comprensión lectora y de análisis de textos.',
  'Tiene dificultades para aplicar estrategias de resolución en actividades académicas.',
  'No cumple de forma constante con la entrega de tareas o actividades.',
  'Muestra escasa participación en las instancias de refuerzo pedagógico.',
  'Presenta bajo nivel de concentración y atención durante las actividades.',
  'Requiere apoyo en manejo del tiempo, planificación y priorización de tareas.',
  'Manifiesta desmotivación o inseguridad frente a nuevos aprendizajes.',
  'Evidencia ausencias frecuentes o inasistencias prolongadas.',
  'Presenta factores personales o emocionales que afectan su desempeño académico.',
  'No aplica de manera sostenida las estrategias de refuerzo propuestas.',
  'Padre de familia no se compromete con el refuerzo académico.',
];

export const SUGERENCIAS_CATALOG: string[] = [
  'Mantener el plan de refuerzo pedagógico hasta observar una mejora sostenida.',
  'Reforzar la comprensión lectora y las estrategias de resolución de actividades.',
  'Implementar tutorías o acompañamientos académicos periódicos (individuales o grupales).',
  'Diseñar actividades que motiven la participación activa y el pensamiento crítico.',
  'Fomentar el acompañamiento familiar y la corresponsabilidad en las tareas escolares.',
  'Coordinar seguimiento con el DECE o servicios de apoyo ante factores psicosociales.',
  'Promover hábitos de estudio, rutinas y técnicas de organización personal.',
  'Incorporar materiales visuales, recursos digitales y actividades prácticas complementarias.',
  'Ajustar las estrategias didácticas al ritmo y estilo de aprendizaje del estudiante.',
  'Evaluar la necesidad de una valoración psicopedagógica si no se observan avances significativos.',
];

export const DECISIONES_CATALOG: {
  id: EarlyAlertDecision;
  label: string;
  desc: string;
}[] = [
  {
    id: 'cerrar',
    label: 'Cerrar el plan (Supera dificultades)',
    desc: 'Con mejora significativa y sostenida; se notifica al representante. Se registra promedio truncado (tope normativo) y no procede derivar a DECE.',
  },
  {
    id: 'continuar',
    label: 'Continuar con el refuerzo (Persiste sin avance suficiente)',
    desc: 'Sin mejora suficiente tras la intervención formativa; se notifica al representante y, si persiste al cierre, se coordina acta de compromiso con DECE y autoridades.',
  },
  {
    id: 'dece',
    label: 'Derivar a DECE / Evaluación Psicopedagógica UDAI',
    desc: 'Ante mantenimiento bajo 7,00, riesgo psicosocial o inasistencias reiteradas; se notifica al representante y se activa evaluación UDAI/PIAE o protocolo DECE.',
  },
];

export const OBSERVACIONES_NOTA_CATALOG: string[] = [
  'Cumple el refuerzo académico y mejora su calificación.',
  'Participa activamente en el refuerzo y logra mejorar.',
  'Finaliza el refuerzo con avances evidentes y mejora su nota.',
  'Asiste al refuerzo, pero no logra mejorar la calificación.',
  'Cumple parcialmente el refuerzo, sin evidenciar mejora.',
  'No cumple el plan de refuerzo, mantiene la calificación.',
  'No asiste al refuerzo, por tanto no procede mejora.',
  'Solicita mejora, pero no completa el refuerzo académico.',
  'Rinde la mejora directa y obtiene una nota superior.',
  'Efectúa la mejora directa, pero no supera la nota previa.',
];

export const MODALIDADES_CATALOG: string[] = [
  'Presencial',
  'Virtual - Sincrónica',
  'Virtual - Asincrónica',
];

export const TIPOS_ATENCION_CATALOG: string[] = [
  'Tutoría individual',
  'Tutoría grupal',
  'Estudio autodirigido',
];

export const DURACIONES_CATALOG: string[] = [
  '1 día',
  '2 días',
  '3 días',
  '4 días',
  '5 días',
];

export interface StrategyActivityTemplate {
  act: string;
  ev: string;
}

export const ESTRATEGIAS_CATALOG: Record<string, StrategyActivityTemplate[]> = {
  '1. Enseñanza directa': [
    {
      act: 'Realiza una mini-lección guiada en la que el docente explica nuevamente el tema con ejemplos prácticos y el estudiante aplica el procedimiento paso a paso.',
      ev: 'Hoja breve de ejercicios completada y corregida (foto/PDF) + checklist de pasos marcados.',
    },
    {
      act: 'Desarrolla una hoja de repaso estructurada con ejercicios progresivos, iniciando con ejemplos resueltos y finalizando con aplicaciones propias.',
      ev: 'Hoja resuelta completa con correcciones del docente (foto o PDF).',
    },
    {
      act: 'Participa en una sesión de revisión personalizada, donde el docente aclara dudas específicas y ofrece pautas concretas para mejorar el desempeño.',
      ev: 'Registro/bitácora de sesión con dudas abordadas y pautas (captura o acta breve).',
    },
    {
      act: 'Completa un resumen gráfico o conceptual sobre el tema, con apoyo del docente y uso de esquemas, cuadros o mapas sencillos.',
      ev: 'Esquema/mapa/cuadro final del estudiante (foto/archivo PDF).',
    },
    {
      act: 'Escucha y analiza una explicación audiovisual (video breve o animación) y responde preguntas de comprensión guiadas por el docente.',
      ev: 'Cuestionario de comprensión respondido o ficha de ideas clave del video.',
    },
  ],
  '2. Práctica guiada': [
    {
      act: 'Realiza una serie corta de ejercicios o problemas con la supervisión del docente, quien retroalimenta en tiempo real cada respuesta.',
      ev: 'Hoja/captura con ítems resueltos y correcciones evidenciadas.',
    },
    {
      act: 'Participa en una actividad práctica paso a paso, donde cada estudiante explica su procedimiento y compara resultados con el grupo.',
      ev: 'Registro del procedimiento u hoja con resultado final.',
    },
    {
      act: 'Resuelve un reto o caso práctico con apoyo de materiales o recursos digitales, explicando el razonamiento utilizado.',
      ev: 'Entregable con solución y breve justificación (doc/PDF) o foto del producto.',
    },
    {
      act: 'Desarrolla una ficha de autoevaluación en la que compara sus respuestas con un modelo correcto y anota sus errores más comunes.',
      ev: 'Ficha completa de autoevaluación + lista de errores frecuentes.',
    },
    {
      act: 'Completa una actividad de aplicación inmediata: usa lo aprendido en una situación real o simulada dentro del aula.',
      ev: 'Producto/registro de desempeño (foto, checklist de observación o captura de plataforma).',
    },
  ],
  '3. Discusión dirigida': [
    {
      act: 'Participa en una conversación guiada donde se analizan errores frecuentes y se proponen estrategias para corregirlos.',
      ev: 'Acta/minuta con errores detectados y estrategias acordadas.',
    },
    {
      act: 'Expone sus ideas o procedimientos ante el grupo y recibe retroalimentación colectiva sobre la claridad y exactitud de su explicación.',
      ev: 'Rúbrica de exposición completada + foto de diapositiva/afiche o enlace al archivo.',
    },
    {
      act: 'Argumenta su respuesta o postura frente a un problema, aplicando razonamiento lógico y respetando las opiniones de otros compañeros.',
      ev: 'Texto breve o audio (1–2 min) con postura y evidencias utilizadas.',
    },
    {
      act: 'Responde una serie de preguntas orientadoras que ayudan a conectar el tema con la vida cotidiana o con aprendizajes previos.',
      ev: 'Hoja/captura con respuestas a 5–7 preguntas.',
    },
    {
      act: 'Colabora en una lluvia de ideas o debate corto para identificar causas y soluciones a una dificultad académica común.',
      ev: 'Acta con causas y soluciones priorizadas (lista de acuerdos).',
    },
  ],
  '4. Aprendizaje Basado en Problemas (ABP)': [
    {
      act: 'Enfrenta un caso o situación real que requiere aplicar los contenidos estudiados para encontrar una solución sustentada.',
      ev: 'Informe de solución (1 página) con procedimiento y respuesta final.',
    },
    {
      act: 'Trabaja en pequeños grupos para analizar una situación problemática, formular hipótesis y presentar conclusiones con evidencia.',
      ev: 'Matriz/cuadro de análisis y conclusiones con evidencias (PDF/foto).',
    },
    {
      act: 'Diseña una estrategia de resolución paso a paso, aplicando conocimientos y habilidades vistas en clase.',
      ev: 'Plan/diagrama de pasos propuesto (plantilla completa).',
    },
  ],
  '5. Aprendizaje Basado en Proyectos (ABProyectos)': [
    {
      act: 'Desarrolla un proyecto breve que relacione el tema con un contexto real (por ejemplo: elaborar un afiche, infografía, experimento o presentación).',
      ev: 'Producto final (afiche/infografía/experimento/presentación) con foto/archivo.',
    },
    {
      act: 'Crea un producto tangible o digital que demuestre la aplicación práctica del aprendizaje reforzado.',
      ev: 'Archivo exportado o foto del producto + rúbrica aplicada.',
    },
  ],
  '6. Aprendizaje Basado en Experiencias': [
    {
      act: 'Participa en una actividad vivencial o experimento sencillo para observar un fenómeno y explicar lo que ocurre.',
      ev: 'Tabla de observación completada + conclusión + foto del montaje.',
    },
    {
      act: 'Aplica lo aprendido en una situación cotidiana o práctica doméstica, registrando el resultado con foto o nota.',
      ev: 'Foto del antes/después o nota que describa la aplicación y resultado.',
    },
  ],
  '7. Estudio autodirigido': [
    {
      act: 'Completa una guía de repaso o cuestionario en casa, con tiempo definido y espacio para autoevaluar su progreso.',
      ev: 'Guía resuelta + autoevaluación (clave o checklist).',
    },
    {
      act: 'Usa una plataforma digital educativa para reforzar el tema y toma captura de sus resultados.',
      ev: 'Capturas de progreso/resultados del módulo trabajado.',
    },
  ],
  '8. Metacognición y hábitos de estudio': [
    {
      act: "Escribe un breve texto tipo 'Hoy aprendí…' donde identifique su logro, su error y su plan de mejora.",
      ev: 'Entrada en diario con los tres apartados (logro, error, acción de mejora).',
    },
    {
      act: 'Organiza su plan de estudio semanal, asignando tiempos para repaso, lectura y descanso.',
      ev: 'Plan/agenda (plantilla SMART) con bloques y tiempos definidos.',
    },
  ],
};

export const MESES_LECTIVOS: string[] = [
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
];

export const DEFAULT_SKILL_BANK: SkillBankItem[] = [
  {
    destreza:
      'M.4.1.10. Resolver ecuaciones de primer grado con una incógnita en Z en la solución de problemas.',
    objetivo:
      'O.M.4.2. Reconocer y aplicar las propiedades conmutativa, asociativa y distributiva para la resolución de problemas.',
  },
  {
    destreza:
      'LL.4.3.2. Construir significados implícitos al inferir el tema, el punto de vista del autor, las motivaciones y argumentos de un texto.',
    objetivo:
      'O.LL.4.6. Leer de manera autónoma textos no literarios con fines de recreación, información y aprendizaje.',
  },
  {
    destreza:
      'TEC.ROB.1. Diseñar algoritmos secuenciales y condicionales integrando sensores ultrasónicos y actuadores PWM en simulador.',
    objetivo:
      'O.TEC.ROB.1. Desarrollar soluciones mecatrónicas básicas mediante programación estructurada y pruebas iterativas.',
  },
  {
    destreza:
      'TEC.COMP.2. Organizar datos numéricos en hojas de cálculo aplicando fórmulas básicas y validación visual de resultados.',
    objetivo:
      'O.TEC.COMP.2. Utilizar herramientas ofimáticas con autonomía para resolver problemas escolares cotidianos.',
  },
];
