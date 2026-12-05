export function Form() {
  async function submit(): Promise<void> {
    'use server';
  }
  return <form action={submit} />;
}
