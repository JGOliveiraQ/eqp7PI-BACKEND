export const autorizar = (...tiposPermitidos) => (req, res, next) => {
  if (!req.usuario || !tiposPermitidos.includes(req.usuario.tipo)) {
    return res.status(403).json({ message: "Você não tem permissão para realizar esta ação." });
  }

  return next();
};
