import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema(
  {
    destinatarioId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    tipoDestinatario: { type: String, enum: ["PACIENTE", "MEDICO", "ADMIN"], required: true },
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true, versionKey: false }
);

pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });

export default mongoose.model("PushSubscription", pushSubscriptionSchema);
