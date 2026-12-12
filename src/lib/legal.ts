import type { Lang } from "./settingsStore";

export interface AgreementText {
  paragraphs: string[];
  /** Шутка в самом конце, выводится отдельно и приглушённо. */
  easter: string;
}

export const AGREEMENT: Record<Lang, AgreementText> = {
  ru: {
    paragraphs: [
      "Программа Vellum предоставляется «как есть» (as is), без каких-либо гарантий, явных или подразумеваемых, включая гарантии пригодности для конкретной цели и отсутствия ошибок в работе.",
      "Автор не несёт ответственности за любые прямые или косвенные убытки, потерю документов, данных или иной ущерб, возникшие в результате использования программы или невозможности её использования.",
      "Все документы, профиль и настройки хранятся локально на вашем устройстве. Автор не получает доступ к вашим файлам, не собирает статистику использования и не хранит ваши данные на серверах.",
      "Вы самостоятельно отвечаете за сохранность своих документов и за резервные копии. Рекомендуется время от времени экспортировать важные работы в формат .vellum или .docx и хранить копии отдельно.",
      "Вы обязуетесь использовать программу в соответствии с законодательством вашей страны и не применять её для действий, нарушающих права третьих лиц.",
      "Продолжая пользоваться программой, вы принимаете настоящее соглашение. Если вы не согласны с его условиями, прекратите использование и удалите программу с устройства.",
      "Автор вправе изменять функциональность программы и текст соглашения. Новая версия текста вступает в силу с момента выхода в программе.",
    ],
    easter:
      "Поздравляем, вы дочитали до конца! Это была затычка для прикола: серверов у Vellum нет, никакой облачной синхронизации нет, все документы и настройки хранятся локально у вас на ПК. Если вы дочитали до этого места, вы зря потратили время.",
  },
  en: {
    paragraphs: [
      'Vellum is provided "as is", without any warranty, express or implied, including warranties of fitness for a particular purpose and of error-free operation.',
      "The author is not liable for any direct or indirect damages, loss of documents or data, or any other harm arising from the use of, or inability to use, the software.",
      "All documents, profile data and settings are stored locally on your device. The author does not access your files, does not collect usage statistics and does not keep your data on servers.",
      "You are responsible for the safety of your documents and for backups. It is recommended to export important work to .vellum or .docx from time to time and keep copies separately.",
      "You agree to use the software in accordance with the laws of your country and not to use it for actions that infringe the rights of others.",
      "By continuing to use the software you accept this agreement. If you do not agree with its terms, stop using the software and remove it from your device.",
      "The author may change the functionality of the software and the text of this agreement. A new version takes effect when released in the software.",
    ],
    easter:
      "Congratulations, you read to the end! This was a placeholder for fun: Vellum has no servers and no cloud sync, and all documents and settings are stored locally on your PC. If you read this far, you wasted your time.",
  },
};
