export const displayName = ({ name, email }: { name: string; email: string }) =>
  name || email.split("@")[0];
