import { Kafka } from "kafkajs";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();
export const startSendMailConsumer = async() => {

    try{

        const kafka = new Kafka({
            clientId: "mail-service",
            brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
        });

        const consumer = kafka.consumer({groupId:"mail-service-group"})

        await consumer.connect();

        const topicName ="send-mail";

        await consumer.subscribe({topic:topicName, fromBeginning:false})

        console.log("Mail Services Consumer started listening :)")

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const { to, subject, html } = JSON.parse(
            message.value?.toString() || "{}"
          );

          const transporter = nodemailer.createTransport({
            host: "smtp.gmail.com",
            port: 465,
            secure: true,
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            },
          });

          await transporter.sendMail({
            from: "Hireheaven <no-reply>",
            to,
            subject,
            html,
          });

          console.log(`Mail has been sent to ${to}`);
        } catch (error) {
          console.log("Failed to send mail", error);
        }
      },
    });
    }
    catch (error) {
 console.log("failed to start kafka consumer", error);
    }
}
