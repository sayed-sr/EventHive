export type FieldError = { field: string; message: string };

export class AppError extends Error {

  public readonly statusCode: number;

  public readonly errors?: FieldError[];


  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);

    this.statusCode = statusCode;

    this.errors = errors;


    
    Error.captureStackTrace?.(this, this.constructor);
  }
}