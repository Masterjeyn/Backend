describe('Equipos API', () => {
  const base = 'http://localhost:5000/api/equipos';

  it('GET /api/equipos should return 200 and pagination', async () => {
    const res = await fetch(base);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('data');
    expect(data).toHaveProperty('paginacion');
  });

  it('POST /api/equipos should create or fail on duplicate numeroSerie', async () => {
    const payload = {
      nombre: 'DELL VOSTRO',
      marca: 'DELL',
      modelo: 'VOSTRO 430',
      numeroSerie: 'PD121ER252',
      ubicacion: 'PLANTA',
      estado: 'Activo',
      tipo: 'PORTATIL',
      fechaAlta: new Date().toISOString(),
    };
    const res = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    // Puede ser 201 si no existe, o 400 si ya existe por índice único
    expect([201, 400]).toContain(res.status);
    const data = await res.json();
    if (res.status === 400) {
      expect(data).toHaveProperty('mensaje');
    } else {
      expect(data).toHaveProperty('_id');
    }
  });
});
