import { expect, test } from "bun:test";
import { ottoConversaSchema, entradaOtto } from "../lib/otto";

test("Otto sends the complete session conversation to the model", () => {
  const conversa = ottoConversaSchema.parse({ mensagens: [
    { role: "user", texto: "Como pago?" },
    { role: "assistant", texto: "Pelo Pix da plataforma." },
    { role: "user", texto: "E a taxa?" },
  ] });
  expect(entradaOtto(conversa.mensagens).map((m) => m.role)).toEqual(["user", "assistant", "user"]);
});

test("Otto rejects a conversation that does not end with a question", () => {
  expect(ottoConversaSchema.safeParse({ mensagens: [{ role: "assistant", texto: "Olá" }] }).success).toBe(false);
});