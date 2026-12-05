import { handleResumePdf } from './resume-pdf.ts';

interface WorkerEnvironment {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** Static pages stay on the assets service; only the live PDF needs server work. */
const worker = {
  fetch(request: Request, environment: WorkerEnvironment): Promise<Response> {
    if (new URL(request.url).pathname === '/api/resume.pdf') return handleResumePdf(request);
    return environment.ASSETS.fetch(request);
  },
};

export default worker;
