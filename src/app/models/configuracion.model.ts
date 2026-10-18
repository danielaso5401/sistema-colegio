export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// ===== Institución =====
export interface Organizacion {
  id_organization: number;
  name: string;
  ruc: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  status: string;
}

export type OrganizacionPayload = Partial<Pick<Organizacion, 'name' | 'ruc' | 'address' | 'phone' | 'email' | 'logo_url'>>;

// ===== Parámetros académicos =====
export interface ParametrosAcademicos {
  nota_minima: string | number;
  nota_maxima: string | number;
  nota_aprobatoria: string | number;
  umbral_a: string | number;
  umbral_ad: string | number;
  personalizado: boolean;
}

export interface ParametrosAcademicosPayload {
  nota_minima: number;
  nota_maxima: number;
  nota_aprobatoria: number;
  umbral_a: number;
  umbral_ad: number;
}

// ===== Estado del correo =====
export type MetodoCorreo = 'GMAIL_API' | 'SMTP' | 'NINGUNO';

export interface EventoCorreo {
  fecha: string;
  destinatario: string;
  asunto?: string;
  detalle?: string;
}

export interface EstadoCorreo {
  metodo: MetodoCorreo;
  gmail_api_conectado: boolean;
  smtp_configurado: boolean;
  remitente_smtp: string | null;
  ultimo_envio_exitoso: EventoCorreo | null;
  ultimo_error: EventoCorreo | null;
}

export interface ResultadoCorreoPrueba {
  metodo: MetodoCorreo;
  destinatario: string;
}

// ===== Mi cuenta =====
export interface MiCuenta {
  id_user: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  id_organization: number;
  status: string;
}

export interface MiCuentaPayload {
  first_name: string;
  last_name: string;
  email: string;
}

export interface CambiarPasswordPayload {
  password_actual: string;
  password_nueva: string;
}
