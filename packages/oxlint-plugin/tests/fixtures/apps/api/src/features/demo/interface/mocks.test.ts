vi.mock('@repo/database');
vi.mock('../application/demo.ts', () => ({ readDemo: vi.fn() }));
vi.mock(import('../infrastructure/demo-repository.ts'));

// 外への通信と、ほかのパッケージは差し替えてよい
vi.mock('../infrastructure/demo-source.ts');
vi.mock('@repo/safe-fetch');
