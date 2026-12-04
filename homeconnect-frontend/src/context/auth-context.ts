import { createContext } from 'react';
import type { User } from '@/schemas/auth';
import type { RegisterPayload } from '@/schemas/auth';

export interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (input: { email: string; password: string }) => Promise<User>;
   signup: (input: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);