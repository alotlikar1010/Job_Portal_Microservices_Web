import "dotenv/config";
import { Kafka } from "kafkajs";

const producer = new Kafka({
  clientId: "auth-service",
  brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
}).producer();

let connection: Promise<void> | undefined;

export async function publishToTopic(topic: string, message: object) {
  connection ??= producer.connect().catch(error => {
    connection = undefined;
    throw error;
  });
  await connection;
  await producer.send({ topic, messages: [{ value: JSON.stringify(message) }] });
}
