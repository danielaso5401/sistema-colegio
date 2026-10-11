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
      email: string;
      role: string;
      id_organization: number;
    };
    access: string;
    refresh: string;
  };
}