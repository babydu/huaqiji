-- profiles: 新增 role 角色列（user/admin），演示账号提权为 admin
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'
  CHECK (role IN ('user', 'admin'));

UPDATE public.profiles SET role = 'admin'
  WHERE id = 'd2300e1f-d4ae-4447-b9db-9a5a4138c724';
