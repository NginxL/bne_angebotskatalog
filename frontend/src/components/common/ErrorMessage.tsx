interface ErrorMessageProps {
  message: string;
  title?: string;
}

export const ErrorMessage = ({ message, title = 'Etwas ist schiefgelaufen.' }: ErrorMessageProps) => (
  <div
    role="alert"
    className="rounded-md border border-red-300 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
  >
    <p className="font-semibold">{title}</p>
    <p className="text-sm">{message}</p>
  </div>
);
