import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { pool } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import type { LoginInput, SignupInput } from "./auth.validation";

const SALT_ROUNDS = 10;

const signupUser = async (payload: SignupInput) =>{
  const { name, email, password, role = "attendee" } = payload;

  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);

  if (existing.rowCount && existing.rowCount > 0) {

  throw new AppError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
      
       VALUES ($1, $2, $3, $4)

       RETURNING id, name, email, role, created_at, updated_at`,


      [name, email, hashedPassword, role],
    );

    return result.rows[0];

  }
  
  catch (error: any){
    if (error?.code === "23505"){
      throw new AppError(409, "Email already registered");
    }
throw error;
  }
};

const loginUser = async (payload: LoginInput) =>{
  const { email, password } = payload;

  const result = await pool.query(
    `SELECT id, name, email, password, role FROM users WHERE email = $1`,
    [email],
  );

  const user = result.rows[0];
  if (!user)
     {
    throw new AppError(401, "Invalid email or password");
  }

  const matched = await bcrypt.compare(password, user.password);
  if (!matched)
     {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, env.jwtSecret,
     {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
};
};

export const authService = {

  signupUser,
  loginUser,
};