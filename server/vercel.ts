import 'dotenv/config';
import type { Request, Response } from 'express';
import { app } from '../server';

export default function handler(req: Request, res: Response) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('__route');
  if ((url.pathname === '/api' || url.pathname === '/api/index') && route) {
    url.searchParams.delete('__route');
    const query = url.searchParams.toString();
    req.url = `/api/${route.replace(/^\/+/, '')}${query ? `?${query}` : ''}`;
  }
  return app(req, res);
}
