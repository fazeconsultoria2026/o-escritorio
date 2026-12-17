begin;

alter type public.segment_type add value if not exists 'real_estate';
alter type public.segment_type add value if not exists 'vehicle_sales';
alter type public.segment_type add value if not exists 'barbershop';
alter type public.segment_type add value if not exists 'beauty_salon';
alter type public.segment_type add value if not exists 'drivers';
alter type public.segment_type add value if not exists 'industry';
alter type public.segment_type add value if not exists 'veterinary';
alter type public.segment_type add value if not exists 'pet_shop';
alter type public.segment_type add value if not exists 'web_design';
alter type public.segment_type add value if not exists 'software_development';
alter type public.segment_type add value if not exists 'clinical_labs';
alter type public.segment_type add value if not exists 'music';
alter type public.segment_type add value if not exists 'other';

commit;

