/** Ошибка API: общий текст и ошибки по полям формы (из ProblemDetails ASP.NET Core). */
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}
