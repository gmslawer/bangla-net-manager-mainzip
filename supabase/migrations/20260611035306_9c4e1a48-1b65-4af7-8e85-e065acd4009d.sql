CREATE TABLE public.olt_ingest_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  olt_id uuid REFERENCES public.olt_devices(id) ON DELETE CASCADE,
  olt_id_raw text,
  status_code integer NOT NULL,
  ok boolean NOT NULL DEFAULT false,
  error_message text,
  error_details jsonb,
  payload jsonb,
  ip text,
  user_agent text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX olt_ingest_logs_olt_id_created_idx ON public.olt_ingest_logs (olt_id, created_at DESC);
CREATE INDEX olt_ingest_logs_created_idx ON public.olt_ingest_logs (created_at DESC);

GRANT SELECT ON public.olt_ingest_logs TO authenticated;
GRANT ALL ON public.olt_ingest_logs TO service_role;

ALTER TABLE public.olt_ingest_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view their OLT ingest logs"
ON public.olt_ingest_logs FOR SELECT
TO authenticated
USING (
  olt_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.olt_devices d
    WHERE d.id = olt_ingest_logs.olt_id
      AND (d.owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role))
  )
);

CREATE POLICY "Admins view all ingest logs"
ON public.olt_ingest_logs FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER TABLE public.olt_devices ADD COLUMN IF NOT EXISTS last_payload jsonb;
ALTER TABLE public.olt_devices ADD COLUMN IF NOT EXISTS last_payload_at timestamp with time zone;
ALTER TABLE public.olt_devices ADD COLUMN IF NOT EXISTS last_ingest_error text;
ALTER TABLE public.olt_devices ADD COLUMN IF NOT EXISTS last_ingest_error_at timestamp with time zone;