/**
 * The forms validate with zod through @hookform/resolvers. With zod 4 and resolvers 3.x
 * the resolver did not recognise zod 4 errors and rethrew them: the sign-in form showed no
 * field message and the error escaped as an unhandled rejection. This keeps the pair
 * compatible: invalid input must come back as field errors, not as a thrown error.
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const signInSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

const options = { fields: {}, shouldUseNativeValidation: false } as never;

describe("zod + @hookform/resolvers", () => {
  it("returns field errors for invalid input instead of throwing", async () => {
    const result = await zodResolver(signInSchema)({ email: "x", password: "123" }, undefined, options);
    expect(result.values).toEqual({});
    expect(result.errors.email?.message).toBe("Email inválido");
    expect(result.errors.password?.message).toBe("Senha deve ter pelo menos 6 caracteres");
  });

  it("returns the parsed values for valid input", async () => {
    const result = await zodResolver(signInSchema)({ email: "a@b.co", password: "123456" }, undefined, options);
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ email: "a@b.co", password: "123456" });
  });
});
