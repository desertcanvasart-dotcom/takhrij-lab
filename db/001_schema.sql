-- مختبر تخريج الحديث: المخطط الكامل. كل الجداول في مخطط takhrij.


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE SCHEMA IF NOT EXISTS takhrij;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE takhrij.athbat (
    id integer NOT NULL,
    teacher_id integer NOT NULL,
    student_id integer NOT NULL,
    statement text NOT NULL,
    source text NOT NULL
);

CREATE SEQUENCE takhrij.athbat_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.athbat_id_seq OWNED BY takhrij.athbat.id;

CREATE TABLE takhrij.clusters (
    id integer NOT NULL,
    hadith_id integer NOT NULL,
    slug text,
    label text NOT NULL,
    sahabi_id integer
);

COMMENT ON TABLE takhrij.clusters IS 'المدار (قرار خالد 23/12: يُعتمد لفظ «المدار»)';

CREATE SEQUENCE takhrij.clusters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.clusters_id_seq OWNED BY takhrij.clusters.id;

CREATE TABLE takhrij.critic_profiles (
    critic text NOT NULL,
    stance text,
    source text,
    CONSTRAINT critic_profiles_stance_check CHECK ((stance = ANY (ARRAY['متشدد'::text, 'متساهل'::text, 'معتدل'::text])))
);

CREATE TABLE takhrij.critic_statements (
    id integer NOT NULL,
    critic text NOT NULL,
    critic_id integer,
    text_verbatim text NOT NULL,
    location_id integer,
    via text,
    target_type text NOT NULL,
    target_id integer,
    scope_teacher_id integer,
    explained boolean,
    reason text,
    is_researcher boolean DEFAULT false,
    based_on_narrator_id integer,
    verdict_kind text,
    CONSTRAINT critic_statements_target_type_check CHECK ((target_type = ANY (ARRAY['راو'::text, 'صلة'::text, 'طريق'::text, 'حلقة'::text, 'لفظة'::text, 'وجه'::text, 'مخرج'::text, 'حديث'::text]))),
    CONSTRAINT critic_statements_verdict_kind_check CHECK ((verdict_kind = ANY (ARRAY['على الراوي'::text, 'على الحديث بسبب الراوي'::text, 'على الحديث نصًا (باطل/منكر)'::text, 'غير محدد'::text])))
);

CREATE SEQUENCE takhrij.critic_statements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.critic_statements_id_seq OWNED BY takhrij.critic_statements.id;

CREATE TABLE takhrij.critic_terms (
    id integer NOT NULL,
    critic text NOT NULL,
    term text NOT NULL,
    meaning text NOT NULL,
    severity text,
    source text NOT NULL,
    CONSTRAINT critic_terms_severity_check CHECK ((severity = ANY (ARRAY['يسقط عن الاعتبار'::text, 'يُعتبر به'::text, 'توثيق'::text, 'غير محدد'::text])))
);

CREATE SEQUENCE takhrij.critic_terms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.critic_terms_id_seq OWNED BY takhrij.critic_terms.id;

CREATE TABLE takhrij.edition_issues (
    id integer NOT NULL,
    location_id integer NOT NULL,
    kind text NOT NULL,
    evidence text NOT NULL,
    proposed_by text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT edition_issues_kind_check CHECK ((kind = ANY (ARRAY['خطأ مطبعي'::text, 'اختلاف رواية الكتاب'::text, 'اختلاف الترقيم بين الطبعات'::text, 'سقط'::text, 'سبق نظر'::text, 'دخول حديث في حديث'::text, 'تحريف اسم'::text, 'موضع تالف'::text, 'اختلاف الضبط'::text])))
);

CREATE SEQUENCE takhrij.edition_issues_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.edition_issues_id_seq OWNED BY takhrij.edition_issues.id;

CREATE TABLE takhrij.editions (
    id integer NOT NULL,
    work_id integer NOT NULL,
    recension_id integer,
    label text NOT NULL,
    editor text,
    publisher text,
    year text,
    rights_note text
);

CREATE SEQUENCE takhrij.editions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.editions_id_seq OWNED BY takhrij.editions.id;

CREATE TABLE takhrij.hadiths (
    id integer NOT NULL,
    title text NOT NULL,
    is_ibada boolean DEFAULT false,
    leading_matn_location integer
);

CREATE SEQUENCE takhrij.hadiths_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.hadiths_id_seq OWNED BY takhrij.hadiths.id;

CREATE TABLE takhrij.identifications (
    id integer NOT NULL,
    route_link_id integer NOT NULL,
    candidate_id integer,
    status text DEFAULT 'مقترح'::text NOT NULL,
    evidence_kind text,
    evidence text,
    strength text,
    by_whom text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT identifications_evidence_kind_check CHECK ((evidence_kind = ANY (ARRAY['تصريح في طريق آخر'::text, 'قاعدة تلميذ-شيخ'::text, 'إكثار التلميذ'::text, 'الطبقة'::text, 'البلد'::text, 'نص إمام'::text, 'الباحث'::text]))),
    CONSTRAINT identifications_status_check CHECK ((status = ANY (ARRAY['مقترح'::text, 'مقبول'::text, 'مرفوض'::text, 'لا يتعين'::text]))),
    CONSTRAINT identifications_strength_check CHECK ((strength = ANY (ARRAY['قطعية'::text, 'غالبة'::text, 'محتملة'::text])))
);

CREATE SEQUENCE takhrij.identifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.identifications_id_seq OWNED BY takhrij.identifications.id;

CREATE TABLE takhrij.ikhtilat (
    narrator_id integer NOT NULL,
    description text,
    onset_from integer,
    onset_to integer,
    source text,
    disputed text
);

CREATE TABLE takhrij.ikhtilat_students (
    id integer NOT NULL,
    narrator_id integer NOT NULL,
    student_id integer NOT NULL,
    timing text NOT NULL,
    source text NOT NULL,
    disputed text,
    heard_year text,
    heard_place text,
    CONSTRAINT ikhtilat_students_timing_check CHECK ((timing = ANY (ARRAY['قبل الاختلاط'::text, 'بعد الاختلاط'::text, 'قبل وبعد'::text, 'مشكل'::text])))
);

CREATE SEQUENCE takhrij.ikhtilat_students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.ikhtilat_students_id_seq OWNED BY takhrij.ikhtilat_students.id;

CREATE TABLE takhrij.judgments (
    id integer NOT NULL,
    target_type text NOT NULL,
    target_id integer NOT NULL,
    rajih text,
    degree text,
    verdict_text text,
    reasoning text,
    status text DEFAULT 'مبدئي'::text NOT NULL,
    by_whom text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT judgments_status_check CHECK ((status = ANY (ARRAY['مبدئي'::text, 'نهائي'::text, 'لم يترجح'::text]))),
    CONSTRAINT judgments_target_type_check CHECK ((target_type = ANY (ARRAY['طريق'::text, 'مخرج'::text, 'حديث'::text, 'لفظة'::text, 'صلة'::text])))
);

CREATE SEQUENCE takhrij.judgments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.judgments_id_seq OWNED BY takhrij.judgments.id;

CREATE TABLE takhrij.link_hearing (
    route_link_id integer NOT NULL,
    state text NOT NULL,
    evidence text,
    source text,
    CONSTRAINT link_hearing_state_check CHECK ((state = ANY (ARRAY['صرّح بالسماع'::text, 'عنعن'::text, 'غير محسوم'::text, 'نفى إمام سماعه'::text, 'مختلف بين الرواة'::text])))
);

CREATE TABLE takhrij.location_links (
    a integer NOT NULL,
    b integer NOT NULL,
    relation text,
    note text
);

CREATE TABLE takhrij.locations (
    id integer NOT NULL,
    edition_id integer,
    work_id integer NOT NULL,
    volume text,
    page text,
    hadith_no text,
    image_ref text,
    cited_as text
);

CREATE SEQUENCE takhrij.locations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.locations_id_seq OWNED BY takhrij.locations.id;

CREATE TABLE takhrij.name_rules (
    id integer NOT NULL,
    student_id integer NOT NULL,
    ambiguous text NOT NULL,
    resolves_to integer,
    strength text NOT NULL,
    source text NOT NULL,
    CONSTRAINT name_rules_strength_check CHECK ((strength = ANY (ARRAY['قطعية'::text, 'غالبة'::text, 'محتملة'::text])))
);

CREATE SEQUENCE takhrij.name_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.name_rules_id_seq OWNED BY takhrij.name_rules.id;

CREATE TABLE takhrij.narrator_names (
    id integer NOT NULL,
    narrator_id integer NOT NULL,
    form text NOT NULL,
    kind text,
    source text,
    CONSTRAINT narrator_names_kind_check CHECK ((kind = ANY (ARRAY['اسم'::text, 'كنية'::text, 'لقب'::text, 'نسبة'::text, 'اسم مختصر'::text])))
);

CREATE SEQUENCE takhrij.narrator_names_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.narrator_names_id_seq OWNED BY takhrij.narrator_names.id;

CREATE TABLE takhrij.narrator_places (
    id integer NOT NULL,
    narrator_id integer NOT NULL,
    place text NOT NULL,
    kind text,
    period text,
    source text,
    CONSTRAINT narrator_places_kind_check CHECK ((kind = ANY (ARRAY['نسبة'::text, 'سكن'::text, 'رحلة'::text, 'وفاة'::text])))
);

CREATE SEQUENCE takhrij.narrator_places_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.narrator_places_id_seq OWNED BY takhrij.narrator_places.id;

CREATE TABLE takhrij.narrator_source_priority (
    rank integer,
    works text,
    why text
);

CREATE TABLE takhrij.narrators (
    id integer NOT NULL,
    slug text,
    display_name text NOT NULL,
    full_name text,
    death_from integer,
    death_to integer,
    death_source text,
    is_sahabi boolean DEFAULT false,
    sahaba_evidence text,
    notes text,
    birth_from integer,
    birth_to integer,
    birth_source text
);

CREATE SEQUENCE takhrij.narrators_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.narrators_id_seq OWNED BY takhrij.narrators.id;

CREATE TABLE takhrij.pair_facts (
    id integer NOT NULL,
    student_id integer NOT NULL,
    teacher_id integer NOT NULL,
    contemporary text,
    meeting text,
    hearing text,
    relation text,
    narration_count integer,
    evidence text,
    source text,
    by_whom text,
    partial_hearing text,
    CONSTRAINT pair_facts_contemporary_check CHECK ((contemporary = ANY (ARRAY['ثبت'::text, 'لم يثبت'::text, 'نُفي'::text, 'لم يُبحث'::text]))),
    CONSTRAINT pair_facts_hearing_check CHECK ((hearing = ANY (ARRAY['ثبت'::text, 'نُفي'::text, 'مختلف فيه'::text, 'لم يُبحث'::text]))),
    CONSTRAINT pair_facts_meeting_check CHECK ((meeting = ANY (ARRAY['ثبت'::text, 'أمكن'::text, 'نُفي'::text, 'مختلف فيه'::text, 'لم يُبحث'::text]))),
    CONSTRAINT pair_facts_relation_check CHECK ((relation = ANY (ARRAY['اتصال'::text, 'انقطاع'::text, 'إرسال خفي'::text, 'تدليس'::text, 'لم يُبحث'::text])))
);

CREATE SEQUENCE takhrij.pair_facts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.pair_facts_id_seq OWNED BY takhrij.pair_facts.id;

CREATE TABLE takhrij.policies (
    key text NOT NULL,
    question text NOT NULL,
    options text[] NOT NULL,
    value text,
    decided_by text,
    decided_at timestamp with time zone,
    source text
);

CREATE TABLE takhrij.qarain (
    id integer NOT NULL,
    variant_point_id integer,
    kind text NOT NULL,
    favors text,
    description text NOT NULL,
    source text,
    cluster_id integer,
    CONSTRAINT qarain_kind_check CHECK ((kind = ANY (ARRAY['أثبت الناس'::text, 'الحفظ'::text, 'العدد'::text, 'مجلس واحد'::text, 'طريقة التحمل'::text, 'سماع قبل الاختلاط'::text, 'سماع بعد الاختلاط'::text, 'نص إمام'::text, 'في الصحيحين'::text, 'تصحيح جمع من الأئمة'::text, 'حكم الأئمة بالبطلان'::text, 'ملازمة التلميذ'::text, 'ضعف التلميذ في هذا الشيخ'::text, 'اتحاد البلد'::text, 'تفرد غير المشهور عن مكثر'::text, 'قول إمام: تفرد به فلان'::text, 'إعراض الشيخين عن الزيادة'::text, 'أخرى'::text])))
);

CREATE SEQUENCE takhrij.qarain_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.qarain_id_seq OWNED BY takhrij.qarain.id;

CREATE TABLE takhrij.recensions (
    id integer NOT NULL,
    work_id integer NOT NULL,
    name text NOT NULL
);

CREATE SEQUENCE takhrij.recensions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.recensions_id_seq OWNED BY takhrij.recensions.id;

CREATE TABLE takhrij.route_links (
    id integer NOT NULL,
    route_id integer NOT NULL,
    "position" integer NOT NULL,
    mention_text text,
    narrator_id integer,
    phrase_from_above text,
    phrase_is_story boolean,
    session_id integer,
    location_id integer
);

CREATE SEQUENCE takhrij.route_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.route_links_id_seq OWNED BY takhrij.route_links.id;

CREATE TABLE takhrij.route_sources (
    route_id integer NOT NULL,
    location_id integer NOT NULL,
    via_work_id integer,
    via_text text
);

CREATE TABLE takhrij.routes (
    id integer NOT NULL,
    slug text,
    hadith_id integer NOT NULL,
    cluster_id integer,
    witness_id integer,
    status text,
    kind text,
    sahabi_as_named text,
    wording text,
    note text,
    is_leading boolean DEFAULT false
);

CREATE SEQUENCE takhrij.routes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.routes_id_seq OWNED BY takhrij.routes.id;

CREATE TABLE takhrij.sahihayn_criticisms (
    id integer NOT NULL,
    book text NOT NULL,
    hadith_ref text NOT NULL,
    critic text NOT NULL,
    about text,
    text_verbatim text,
    source text NOT NULL,
    CONSTRAINT sahihayn_criticisms_about_check CHECK ((about = ANY (ARRAY['السماع'::text, 'الإسناد'::text, 'المتن'::text, 'غير ذلك'::text]))),
    CONSTRAINT sahihayn_criticisms_book_check CHECK ((book = ANY (ARRAY['البخاري'::text, 'مسلم'::text])))
);

CREATE SEQUENCE takhrij.sahihayn_criticisms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.sahihayn_criticisms_id_seq OWNED BY takhrij.sahihayn_criticisms.id;

CREATE TABLE takhrij.search_stages (
    hadith_id integer NOT NULL,
    stage text NOT NULL,
    done boolean DEFAULT false,
    note text,
    CONSTRAINT search_stages_stage_check CHECK ((stage = ANY (ARRAY['تقطيع المتن وجمع المصادر'::text, 'توحيد الطرق'::text, 'دراسة الأسانيد'::text, 'الترجيح'::text])))
);

CREATE TABLE takhrij.searches (
    id integer NOT NULL,
    hadith_id integer,
    query_raw text,
    query_normal text,
    scope text,
    result_note text,
    run_at timestamp with time zone DEFAULT now()
);

CREATE SEQUENCE takhrij.searches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.searches_id_seq OWNED BY takhrij.searches.id;

CREATE TABLE takhrij.sessions (
    id integer NOT NULL,
    teacher_id integer,
    mode text,
    note text,
    source text,
    CONSTRAINT sessions_mode_check CHECK ((mode = ANY (ARRAY['سماع'::text, 'عرض'::text, 'إجازة'::text, 'مناولة'::text, 'كتابة'::text, 'وجادة'::text, 'غير معروف'::text])))
);

CREATE SEQUENCE takhrij.sessions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.sessions_id_seq OWNED BY takhrij.sessions.id;

CREATE TABLE takhrij.tadlis_exceptions (
    id integer NOT NULL,
    narrator_id integer NOT NULL,
    student_id integer,
    condition text NOT NULL,
    source text NOT NULL,
    disputed text
);

CREATE SEQUENCE takhrij.tadlis_exceptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.tadlis_exceptions_id_seq OWNED BY takhrij.tadlis_exceptions.id;

CREATE TABLE takhrij.tadlis_profiles (
    id integer NOT NULL,
    narrator_id integer NOT NULL,
    kind text NOT NULL,
    source text NOT NULL,
    CONSTRAINT tadlis_profiles_kind_check CHECK ((kind = ANY (ARRAY['إسناد'::text, 'شيوخ'::text, 'تسوية'::text, 'قطع'::text, 'عطف'::text])))
);

CREATE SEQUENCE takhrij.tadlis_profiles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.tadlis_profiles_id_seq OWNED BY takhrij.tadlis_profiles.id;

CREATE VIEW takhrij.v_links AS
 SELECT l.route_id,
    r.slug AS route,
    r.cluster_id,
    r.status,
    r.sahabi_as_named,
    l."position",
    n.slug AS narrator,
    s.slug AS student,
    t.slug AS teacher
   FROM ((((((takhrij.route_links l
     JOIN takhrij.routes r ON ((r.id = l.route_id)))
     JOIN takhrij.narrators n ON ((n.id = l.narrator_id)))
     LEFT JOIN takhrij.route_links ls ON (((ls.route_id = l.route_id) AND (ls."position" = (l."position" - 1)) AND (ls.location_id IS NULL))))
     LEFT JOIN takhrij.narrators s ON ((s.id = ls.narrator_id)))
     LEFT JOIN takhrij.route_links lt ON (((lt.route_id = l.route_id) AND (lt."position" = (l."position" + 1)) AND (lt.location_id IS NULL))))
     LEFT JOIN takhrij.narrators t ON ((t.id = lt.narrator_id)))
  WHERE (l.location_id IS NULL);

CREATE TABLE takhrij.variant_points (
    id integer NOT NULL,
    hadith_id integer NOT NULL,
    cluster_id integer,
    place text NOT NULL,
    description text NOT NULL,
    ibada_wording boolean DEFAULT false,
    explanation text,
    CONSTRAINT variant_points_explanation_check CHECK ((explanation = ANY (ARRAY['اختصار متعمد'::text, 'عدم حفظ'::text, 'رواية بالمعنى'::text, 'شك فطرح (وقف/إرسال)'::text, 'لم يُحدد'::text]))),
    CONSTRAINT variant_points_place_check CHECK ((place = ANY (ARRAY['سند'::text, 'متن'::text])))
);

CREATE SEQUENCE takhrij.variant_points_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.variant_points_id_seq OWNED BY takhrij.variant_points.id;

CREATE TABLE takhrij.variant_readings (
    variant_point_id integer NOT NULL,
    route_id integer NOT NULL,
    presence text NOT NULL,
    value text
);

CREATE TABLE takhrij.weak_in_teacher (
    id integer NOT NULL,
    student_id integer,
    teacher_id integer,
    statement text NOT NULL,
    source text NOT NULL
);

CREATE SEQUENCE takhrij.weak_in_teacher_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.weak_in_teacher_id_seq OWNED BY takhrij.weak_in_teacher.id;

CREATE TABLE takhrij.witness_readings (
    id integer NOT NULL,
    witness_id integer NOT NULL,
    reading_text text NOT NULL,
    reason text NOT NULL,
    proposed_by text,
    supersedes integer,
    created_at timestamp with time zone DEFAULT now()
);

CREATE SEQUENCE takhrij.witness_readings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.witness_readings_id_seq OWNED BY takhrij.witness_readings.id;

CREATE TABLE takhrij.witnesses (
    id integer NOT NULL,
    location_id integer NOT NULL,
    raw_text text NOT NULL,
    isnad_text text,
    matn_text text,
    entered_by text,
    created_at timestamp with time zone DEFAULT now(),
    matn_omitted text
);

CREATE SEQUENCE takhrij.witnesses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.witnesses_id_seq OWNED BY takhrij.witnesses.id;

CREATE TABLE takhrij.works (
    id integer NOT NULL,
    title text NOT NULL,
    author text,
    author_death integer,
    kind text,
    has_isnad boolean DEFAULT true,
    notes text,
    CONSTRAINT works_kind_check CHECK ((kind = ANY (ARRAY['مسند'::text, 'سنن'::text, 'مصنف'::text, 'جامع'::text, 'معجم'::text, 'جزء'::text, 'علل'::text, 'رجال'::text, 'شرح'::text, 'مختصر'::text, 'تخريج'::text, 'مصطلح'::text, 'أخرى'::text])))
);

CREATE SEQUENCE takhrij.works_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE takhrij.works_id_seq OWNED BY takhrij.works.id;

ALTER TABLE ONLY takhrij.athbat ALTER COLUMN id SET DEFAULT nextval('takhrij.athbat_id_seq'::regclass);

ALTER TABLE ONLY takhrij.clusters ALTER COLUMN id SET DEFAULT nextval('takhrij.clusters_id_seq'::regclass);

ALTER TABLE ONLY takhrij.critic_statements ALTER COLUMN id SET DEFAULT nextval('takhrij.critic_statements_id_seq'::regclass);

ALTER TABLE ONLY takhrij.critic_terms ALTER COLUMN id SET DEFAULT nextval('takhrij.critic_terms_id_seq'::regclass);

ALTER TABLE ONLY takhrij.edition_issues ALTER COLUMN id SET DEFAULT nextval('takhrij.edition_issues_id_seq'::regclass);

ALTER TABLE ONLY takhrij.editions ALTER COLUMN id SET DEFAULT nextval('takhrij.editions_id_seq'::regclass);

ALTER TABLE ONLY takhrij.hadiths ALTER COLUMN id SET DEFAULT nextval('takhrij.hadiths_id_seq'::regclass);

ALTER TABLE ONLY takhrij.identifications ALTER COLUMN id SET DEFAULT nextval('takhrij.identifications_id_seq'::regclass);

ALTER TABLE ONLY takhrij.ikhtilat_students ALTER COLUMN id SET DEFAULT nextval('takhrij.ikhtilat_students_id_seq'::regclass);

ALTER TABLE ONLY takhrij.judgments ALTER COLUMN id SET DEFAULT nextval('takhrij.judgments_id_seq'::regclass);

ALTER TABLE ONLY takhrij.locations ALTER COLUMN id SET DEFAULT nextval('takhrij.locations_id_seq'::regclass);

ALTER TABLE ONLY takhrij.name_rules ALTER COLUMN id SET DEFAULT nextval('takhrij.name_rules_id_seq'::regclass);

ALTER TABLE ONLY takhrij.narrator_names ALTER COLUMN id SET DEFAULT nextval('takhrij.narrator_names_id_seq'::regclass);

ALTER TABLE ONLY takhrij.narrator_places ALTER COLUMN id SET DEFAULT nextval('takhrij.narrator_places_id_seq'::regclass);

ALTER TABLE ONLY takhrij.narrators ALTER COLUMN id SET DEFAULT nextval('takhrij.narrators_id_seq'::regclass);

ALTER TABLE ONLY takhrij.pair_facts ALTER COLUMN id SET DEFAULT nextval('takhrij.pair_facts_id_seq'::regclass);

ALTER TABLE ONLY takhrij.qarain ALTER COLUMN id SET DEFAULT nextval('takhrij.qarain_id_seq'::regclass);

ALTER TABLE ONLY takhrij.recensions ALTER COLUMN id SET DEFAULT nextval('takhrij.recensions_id_seq'::regclass);

ALTER TABLE ONLY takhrij.route_links ALTER COLUMN id SET DEFAULT nextval('takhrij.route_links_id_seq'::regclass);

ALTER TABLE ONLY takhrij.routes ALTER COLUMN id SET DEFAULT nextval('takhrij.routes_id_seq'::regclass);

ALTER TABLE ONLY takhrij.sahihayn_criticisms ALTER COLUMN id SET DEFAULT nextval('takhrij.sahihayn_criticisms_id_seq'::regclass);

ALTER TABLE ONLY takhrij.searches ALTER COLUMN id SET DEFAULT nextval('takhrij.searches_id_seq'::regclass);

ALTER TABLE ONLY takhrij.sessions ALTER COLUMN id SET DEFAULT nextval('takhrij.sessions_id_seq'::regclass);

ALTER TABLE ONLY takhrij.tadlis_exceptions ALTER COLUMN id SET DEFAULT nextval('takhrij.tadlis_exceptions_id_seq'::regclass);

ALTER TABLE ONLY takhrij.tadlis_profiles ALTER COLUMN id SET DEFAULT nextval('takhrij.tadlis_profiles_id_seq'::regclass);

ALTER TABLE ONLY takhrij.variant_points ALTER COLUMN id SET DEFAULT nextval('takhrij.variant_points_id_seq'::regclass);

ALTER TABLE ONLY takhrij.weak_in_teacher ALTER COLUMN id SET DEFAULT nextval('takhrij.weak_in_teacher_id_seq'::regclass);

ALTER TABLE ONLY takhrij.witness_readings ALTER COLUMN id SET DEFAULT nextval('takhrij.witness_readings_id_seq'::regclass);

ALTER TABLE ONLY takhrij.witnesses ALTER COLUMN id SET DEFAULT nextval('takhrij.witnesses_id_seq'::regclass);

ALTER TABLE ONLY takhrij.works ALTER COLUMN id SET DEFAULT nextval('takhrij.works_id_seq'::regclass);

ALTER TABLE ONLY takhrij.athbat
    ADD CONSTRAINT athbat_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.clusters
    ADD CONSTRAINT clusters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.critic_profiles
    ADD CONSTRAINT critic_profiles_pkey PRIMARY KEY (critic);

ALTER TABLE ONLY takhrij.critic_statements
    ADD CONSTRAINT critic_statements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.critic_terms
    ADD CONSTRAINT critic_terms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.edition_issues
    ADD CONSTRAINT edition_issues_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.editions
    ADD CONSTRAINT editions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.hadiths
    ADD CONSTRAINT hadiths_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.identifications
    ADD CONSTRAINT identifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.ikhtilat
    ADD CONSTRAINT ikhtilat_pkey PRIMARY KEY (narrator_id);

ALTER TABLE ONLY takhrij.ikhtilat_students
    ADD CONSTRAINT ikhtilat_students_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.judgments
    ADD CONSTRAINT judgments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.link_hearing
    ADD CONSTRAINT link_hearing_pkey PRIMARY KEY (route_link_id);

ALTER TABLE ONLY takhrij.location_links
    ADD CONSTRAINT location_links_pkey PRIMARY KEY (a, b);

ALTER TABLE ONLY takhrij.locations
    ADD CONSTRAINT locations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.name_rules
    ADD CONSTRAINT name_rules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.narrator_names
    ADD CONSTRAINT narrator_names_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.narrator_places
    ADD CONSTRAINT narrator_places_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.narrators
    ADD CONSTRAINT narrators_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.narrators
    ADD CONSTRAINT narrators_slug_key UNIQUE (slug);

ALTER TABLE ONLY takhrij.pair_facts
    ADD CONSTRAINT pair_facts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.pair_facts
    ADD CONSTRAINT pair_facts_student_id_teacher_id_key UNIQUE (student_id, teacher_id);

ALTER TABLE ONLY takhrij.policies
    ADD CONSTRAINT policies_pkey PRIMARY KEY (key);

ALTER TABLE ONLY takhrij.qarain
    ADD CONSTRAINT qarain_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.recensions
    ADD CONSTRAINT recensions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.route_links
    ADD CONSTRAINT route_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.route_sources
    ADD CONSTRAINT route_sources_pkey PRIMARY KEY (route_id, location_id);

ALTER TABLE ONLY takhrij.routes
    ADD CONSTRAINT routes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.sahihayn_criticisms
    ADD CONSTRAINT sahihayn_criticisms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.search_stages
    ADD CONSTRAINT search_stages_pkey PRIMARY KEY (hadith_id, stage);

ALTER TABLE ONLY takhrij.searches
    ADD CONSTRAINT searches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.tadlis_exceptions
    ADD CONSTRAINT tadlis_exceptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.tadlis_profiles
    ADD CONSTRAINT tadlis_profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.variant_points
    ADD CONSTRAINT variant_points_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.variant_readings
    ADD CONSTRAINT variant_readings_pkey PRIMARY KEY (variant_point_id, route_id);

ALTER TABLE ONLY takhrij.weak_in_teacher
    ADD CONSTRAINT weak_in_teacher_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.witness_readings
    ADD CONSTRAINT witness_readings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.witnesses
    ADD CONSTRAINT witnesses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY takhrij.works
    ADD CONSTRAINT works_pkey PRIMARY KEY (id);

CREATE INDEX narrator_names_form_idx ON takhrij.narrator_names USING gin (form extensions.gin_trgm_ops);

CREATE UNIQUE INDEX route_links_uq ON takhrij.route_links USING btree (route_id, COALESCE(location_id, 0), "position");

ALTER TABLE ONLY takhrij.athbat
    ADD CONSTRAINT athbat_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.athbat
    ADD CONSTRAINT athbat_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.clusters
    ADD CONSTRAINT clusters_hadith_id_fkey FOREIGN KEY (hadith_id) REFERENCES takhrij.hadiths(id);

ALTER TABLE ONLY takhrij.clusters
    ADD CONSTRAINT clusters_sahabi_id_fkey FOREIGN KEY (sahabi_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.critic_statements
    ADD CONSTRAINT critic_statements_based_on_narrator_id_fkey FOREIGN KEY (based_on_narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.critic_statements
    ADD CONSTRAINT critic_statements_critic_id_fkey FOREIGN KEY (critic_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.critic_statements
    ADD CONSTRAINT critic_statements_location_id_fkey FOREIGN KEY (location_id) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.critic_statements
    ADD CONSTRAINT critic_statements_scope_teacher_id_fkey FOREIGN KEY (scope_teacher_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.edition_issues
    ADD CONSTRAINT edition_issues_location_id_fkey FOREIGN KEY (location_id) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.editions
    ADD CONSTRAINT editions_recension_id_fkey FOREIGN KEY (recension_id) REFERENCES takhrij.recensions(id);

ALTER TABLE ONLY takhrij.editions
    ADD CONSTRAINT editions_work_id_fkey FOREIGN KEY (work_id) REFERENCES takhrij.works(id);

ALTER TABLE ONLY takhrij.hadiths
    ADD CONSTRAINT hadiths_leading_matn_location_fkey FOREIGN KEY (leading_matn_location) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.identifications
    ADD CONSTRAINT identifications_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.identifications
    ADD CONSTRAINT identifications_route_link_id_fkey FOREIGN KEY (route_link_id) REFERENCES takhrij.route_links(id);

ALTER TABLE ONLY takhrij.ikhtilat
    ADD CONSTRAINT ikhtilat_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.ikhtilat_students
    ADD CONSTRAINT ikhtilat_students_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.ikhtilat_students
    ADD CONSTRAINT ikhtilat_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.link_hearing
    ADD CONSTRAINT link_hearing_route_link_id_fkey FOREIGN KEY (route_link_id) REFERENCES takhrij.route_links(id);

ALTER TABLE ONLY takhrij.location_links
    ADD CONSTRAINT location_links_a_fkey FOREIGN KEY (a) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.location_links
    ADD CONSTRAINT location_links_b_fkey FOREIGN KEY (b) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.locations
    ADD CONSTRAINT locations_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES takhrij.editions(id);

ALTER TABLE ONLY takhrij.locations
    ADD CONSTRAINT locations_work_id_fkey FOREIGN KEY (work_id) REFERENCES takhrij.works(id);

ALTER TABLE ONLY takhrij.name_rules
    ADD CONSTRAINT name_rules_resolves_to_fkey FOREIGN KEY (resolves_to) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.name_rules
    ADD CONSTRAINT name_rules_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.narrator_names
    ADD CONSTRAINT narrator_names_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.narrator_places
    ADD CONSTRAINT narrator_places_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.pair_facts
    ADD CONSTRAINT pair_facts_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.pair_facts
    ADD CONSTRAINT pair_facts_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.qarain
    ADD CONSTRAINT qarain_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES takhrij.clusters(id);

ALTER TABLE ONLY takhrij.qarain
    ADD CONSTRAINT qarain_variant_point_id_fkey FOREIGN KEY (variant_point_id) REFERENCES takhrij.variant_points(id);

ALTER TABLE ONLY takhrij.recensions
    ADD CONSTRAINT recensions_work_id_fkey FOREIGN KEY (work_id) REFERENCES takhrij.works(id);

ALTER TABLE ONLY takhrij.route_links
    ADD CONSTRAINT route_links_location_id_fkey FOREIGN KEY (location_id) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.route_links
    ADD CONSTRAINT route_links_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.route_links
    ADD CONSTRAINT route_links_route_id_fkey FOREIGN KEY (route_id) REFERENCES takhrij.routes(id);

ALTER TABLE ONLY takhrij.route_links
    ADD CONSTRAINT route_links_session_id_fkey FOREIGN KEY (session_id) REFERENCES takhrij.sessions(id);

ALTER TABLE ONLY takhrij.route_sources
    ADD CONSTRAINT route_sources_location_id_fkey FOREIGN KEY (location_id) REFERENCES takhrij.locations(id);

ALTER TABLE ONLY takhrij.route_sources
    ADD CONSTRAINT route_sources_route_id_fkey FOREIGN KEY (route_id) REFERENCES takhrij.routes(id);

ALTER TABLE ONLY takhrij.route_sources
    ADD CONSTRAINT route_sources_via_work_id_fkey FOREIGN KEY (via_work_id) REFERENCES takhrij.works(id);

ALTER TABLE ONLY takhrij.routes
    ADD CONSTRAINT routes_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES takhrij.clusters(id);

ALTER TABLE ONLY takhrij.routes
    ADD CONSTRAINT routes_hadith_id_fkey FOREIGN KEY (hadith_id) REFERENCES takhrij.hadiths(id);

ALTER TABLE ONLY takhrij.routes
    ADD CONSTRAINT routes_witness_id_fkey FOREIGN KEY (witness_id) REFERENCES takhrij.witnesses(id);

ALTER TABLE ONLY takhrij.search_stages
    ADD CONSTRAINT search_stages_hadith_id_fkey FOREIGN KEY (hadith_id) REFERENCES takhrij.hadiths(id);

ALTER TABLE ONLY takhrij.searches
    ADD CONSTRAINT searches_hadith_id_fkey FOREIGN KEY (hadith_id) REFERENCES takhrij.hadiths(id);

ALTER TABLE ONLY takhrij.sessions
    ADD CONSTRAINT sessions_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.tadlis_exceptions
    ADD CONSTRAINT tadlis_exceptions_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.tadlis_exceptions
    ADD CONSTRAINT tadlis_exceptions_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.tadlis_profiles
    ADD CONSTRAINT tadlis_profiles_narrator_id_fkey FOREIGN KEY (narrator_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.variant_points
    ADD CONSTRAINT variant_points_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES takhrij.clusters(id);

ALTER TABLE ONLY takhrij.variant_points
    ADD CONSTRAINT variant_points_hadith_id_fkey FOREIGN KEY (hadith_id) REFERENCES takhrij.hadiths(id);

ALTER TABLE ONLY takhrij.variant_readings
    ADD CONSTRAINT variant_readings_route_id_fkey FOREIGN KEY (route_id) REFERENCES takhrij.routes(id);

ALTER TABLE ONLY takhrij.variant_readings
    ADD CONSTRAINT variant_readings_variant_point_id_fkey FOREIGN KEY (variant_point_id) REFERENCES takhrij.variant_points(id);

ALTER TABLE ONLY takhrij.weak_in_teacher
    ADD CONSTRAINT weak_in_teacher_student_id_fkey FOREIGN KEY (student_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.weak_in_teacher
    ADD CONSTRAINT weak_in_teacher_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES takhrij.narrators(id);

ALTER TABLE ONLY takhrij.witness_readings
    ADD CONSTRAINT witness_readings_supersedes_fkey FOREIGN KEY (supersedes) REFERENCES takhrij.witness_readings(id);

ALTER TABLE ONLY takhrij.witness_readings
    ADD CONSTRAINT witness_readings_witness_id_fkey FOREIGN KEY (witness_id) REFERENCES takhrij.witnesses(id);

ALTER TABLE ONLY takhrij.witnesses
    ADD CONSTRAINT witnesses_location_id_fkey FOREIGN KEY (location_id) REFERENCES takhrij.locations(id);


