
-- =========================
-- OLT live integration schema
-- =========================

CREATE TABLE public.olt_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_id text NOT NULL,
  name text NOT NULL,
  ip text NOT NULL,
  brand text NOT NULL,
  ports integer NOT NULL DEFAULT 8,
  onu integer NOT NULL DEFAULT 0,
  online integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'offline' CHECK (status IN ('online','offline')),
  username text,
  password text,
  protocol text NOT NULL DEFAULT 'ssh' CHECK (protocol IN ('ssh','telnet','snmp')),
  mgmt_port integer NOT NULL DEFAULT 22,
  api_base_url text,
  endpoint_onu text,
  endpoint_status text,
  agent_token text NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  last_seen timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, display_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.olt_devices TO authenticated;
GRANT ALL ON public.olt_devices TO service_role;

ALTER TABLE public.olt_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage their OLTs"
  ON public.olt_devices FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Admins view all OLTs"
  ON public.olt_devices FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_olt_devices_updated_at
  BEFORE UPDATE ON public.olt_devices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX olt_devices_owner_idx ON public.olt_devices(owner_id);

-- ======= olt_port_stats =======

CREATE TABLE public.olt_port_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  olt_id uuid NOT NULL REFERENCES public.olt_devices(id) ON DELETE CASCADE,
  port_index integer NOT NULL,
  total_onu integer NOT NULL DEFAULT 0,
  online integer NOT NULL DEFAULT 0,
  offline integer NOT NULL DEFAULT 0,
  los integer NOT NULL DEFAULT 0,
  util integer NOT NULL DEFAULT 0,
  captured_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (olt_id, port_index)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.olt_port_stats TO authenticated;
GRANT ALL ON public.olt_port_stats TO service_role;

ALTER TABLE public.olt_port_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view their OLT stats"
  ON public.olt_port_stats FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.olt_devices d
    WHERE d.id = olt_port_stats.olt_id
      AND (d.owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  ));

CREATE INDEX olt_port_stats_olt_idx ON public.olt_port_stats(olt_id);
