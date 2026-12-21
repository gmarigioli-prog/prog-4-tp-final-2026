import type { RequestParamHandler } from "express";

export const validarIdRuta: RequestParamHandler = (_req, res, next, id) => {
  const idNumero = Number(id);
  if (
    !/^[1-9]\d*$/.test(id) ||
    !Number.isInteger(idNumero) ||
    !Number.isSafeInteger(idNumero)
  ) {
    res
      .status(400)
      .json({ error: "El id debe ser un entero positivo válido." });
    return;
  }
  next();
};
