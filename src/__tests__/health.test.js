describe('Backend health', () => {
  it('GET / should respond with JSON and 200', async () => {
    const res = await fetch('http://localhost:5000/');
    expect(res.ok).toBe(true);
    const data = await res.json();
    expect(data).toHaveProperty('mensaje');
  });
});
