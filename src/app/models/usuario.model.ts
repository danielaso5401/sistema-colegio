export interface Usuario {
  id_user?: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password?: string;
  role: 'USER' | 'ADMIN';
  id_organization: number;
  status: 'ACTIVO' | 'INACTIVO';
}