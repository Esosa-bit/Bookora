import { env } from '@/lib/env';

export const socketUrl = new URL(env.VITE_API_URL).origin;