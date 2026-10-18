export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    user: {
      id_user: number;
      username: string;
      first_name?: string;
      last_name?: string;
      email: string;
      role: string;
      id_organization: number;
    };
    access: string;
    refresh: string;
  };
}