"""Idempotent realistic demo seed data (English + Bahasa Melayu workspaces)."""

from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import CoverLetter, InterviewSession, JobWorkspace, Resume
from app.schemas import (
    ATSReport,
    ATSScoreBreakdown,
    BulletSuggestion,
    CertificationItem,
    ContactInfo,
    EducationItem,
    ExperienceItem,
    InterviewCategoryScores,
    InterviewMessage,
    InterviewScorecard,
    ProjectItem,
    QuestionEvaluation,
    ResumeData,
    SkillCategory,
)


def seed_demo_data(db: Session) -> dict:
    """Create sample demo profile + EN & BM workspaces so users can test immediately."""
    existing_demo = db.scalars(select(JobWorkspace).where(JobWorkspace.is_demo.is_(True))).all()
    if existing_demo:
        return {
            "already_seeded": True,
            "workspace_ids": [w.id for w in existing_demo],
            "message": "Sample demo data is already loaded.",
        }

    # 1. Master Base Resume (Aisyah Rahman)
    base_resume_data = ResumeData(
        languages=[dict(id="bm",language="Bahasa Melayu",proficiency="Native"),dict(id="en",language="English",proficiency="MUET Band 5")],
        personal_details=dict(notice_period="1 month",availability="By agreement",transport="Own car"),
        references_on_request=True,
        references=[dict(name="Nur Hana",title="Engineering Manager",company="Kinetix Digital",email="hana@example.com")],
        awards=[dict(title="Innovation Challenge",issuer="Universiti Malaya",date="2021",description="Finalist")],
        contact=ContactInfo(
            full_name="Aisyah Rahman",
            headline="Frontend & Full-Stack Software Engineer",
            email="aisyah.rahman.dev@example.com",
            phone="+60 12-345 6789",
            location="Kuala Lumpur, Malaysia",
            linkedin="linkedin.com/in/aisyah-rahman-dev",
            github="github.com/aisyahrahman",
            portfolio="aisyahrahman.dev",
        ),
        summary=(
            "Product-minded Software Engineer with 3+ years of experience building responsive React and TypeScript web "
            "applications, designing reusable component libraries, and improving web performance for regional SaaS users."
        ),
        experience=[
            ExperienceItem(
                id="exp_1",
                company="Kinetix Digital",
                role="Frontend Software Engineer",
                location="Kuala Lumpur, Malaysia",
                start_date="Jan 2024",
                end_date="Present",
                is_current=True,
                bullets=[
                    "Built and maintained customer-facing checkout and merchant onboarding flows in React, TypeScript, and Tailwind CSS.",
                    "Improved Core Web Vitals (LCP) by 38% across high-traffic mobile dashboards through route-based code splitting and lazy loading.",
                    "Collaborated with backend engineers and product designers to ship an internal design system adopted by 4 product squads.",
                ],
            ),
            ExperienceItem(
                id="exp_2",
                company="ByteCraft Labs",
                role="Junior Web Developer",
                location="Petaling Jaya, Malaysia",
                start_date="Jun 2022",
                end_date="Dec 2023",
                is_current=False,
                bullets=[
                    "Developed analytics dashboards using React, REST APIs, and PostgreSQL-backed FastAPI endpoints for SME retail clients.",
                    "Automated end-to-end regression checks with Playwright, reducing pre-release QA time from 2 days to 4 hours.",
                    "Authored SQL queries and weekly KPI spreadsheets supporting executive pricing reviews.",
                ],
            ),
        ],
        projects=[
            ProjectItem(
                id="proj_1",
                name="TransitPulse KL",
                role="Creator & Frontend Lead",
                tech_stack=["React", "TypeScript", "Vite", "Tailwind CSS", "FastAPI"],
                url="github.com/aisyahrahman/transitpulse-kl",
                date="2025",
                bullets=[
                    "Created a mobile-first Klang Valley rail disruption tracker with live map status cards and bilingual EN/BM UI.",
                    "Reached [N monthly active users] organically after launching in local developer communities.",
                ],
            ),
            ProjectItem(
                id="proj_2",
                name="RetailInsight BI",
                role="Full-Stack Developer",
                tech_stack=["Python", "Pandas", "SQL", "React", "Chart.js"],
                url="github.com/aisyahrahman/retailinsight-bi",
                date="2024",
                bullets=[
                    "Built a CSV-to-dashboard analytics tool allowing café owners to visualize sales seasonality, basket size, and repeat customers.",
                ],
            ),
        ],
        skills=[
            SkillCategory(id="skill_1", category="Frontend", items=["React", "TypeScript", "JavaScript (ES6+)", "HTML5", "CSS3", "Tailwind CSS", "Vite"]),
            SkillCategory(id="skill_2", category="Backend & Data", items=["Python", "FastAPI", "SQL", "PostgreSQL", "Pandas", "REST APIs"]),
            SkillCategory(id="skill_3", category="Testing & Tooling", items=["Playwright", "Jest", "Git", "GitHub Actions", "Figma", "Web Performance"]),
        ],
        education=[
            EducationItem(
                id="edu_1",
                institution="Universiti Malaya",
                degree="Bachelor of Computer Science",
                field_of_study="Software Engineering",
                location="Kuala Lumpur, Malaysia",
                start_date="2019",
                end_date="2022",
                gpa="3.81 / 4.00",
                highlights=["Dean's List (5 semesters)", "Final Year Project: Real-time Queue Analytics for Campus Clinics"],
            )
        ],
        certifications=[
            CertificationItem(id="cert_1", name="Meta Front-End Developer Professional Certificate", issuer="Coursera", date="2023"),
        ],
    )

    base_resume = Resume(
        title="Aisyah Rahman — Master Resume",
        is_base=True,
        workspace_id=None,
        template_id="modern",
        language="en",
        content_json=base_resume_data.model_dump_json(),
    )
    db.add(base_resume)
    db.flush()

    # 2. Workspace 1: Frontend Developer @ Grab (EN)
    grab_jd = (
        "Role: Frontend Developer @ Grab (Kuala Lumpur)\n\n"
        "We are looking for a Frontend Developer to build resilient, accessible, high-performance web applications "
        "serving millions of consumers and merchant partners across Southeast Asia.\n\n"
        "Requirements:\n"
        "- 2+ years of experience with React, TypeScript, and modern state management\n"
        "- Strong understanding of Web Performance, Core Web Vitals (LCP, CLS), and responsive mobile-first design\n"
        "- Experience building reusable UI component libraries / design systems\n"
        "- Familiarity with automated testing (Jest, Playwright, Cypress) and CI/CD pipelines\n"
        "- Experience integrating REST/GraphQL APIs and telemetry/analytics\n"
        "- Bonus: Bilingual UX (English & Bahasa Melayu) and A/B experimentation"
    )
    grab_ws = JobWorkspace(
        title="Frontend Developer @ Grab",
        company="Grab",
        role_title="Frontend Developer",
        job_description=grab_jd,
        detected_language="en",
        base_resume_id=base_resume.id,
        status="interview_ready",
        is_demo=True,
    )
    db.add(grab_ws)
    db.flush()

    grab_tailored_data = base_resume_data.model_copy(deep=True)
    grab_tailored_data.contact.headline = "Frontend Developer | React, TypeScript & Design Systems"
    grab_tailored_data.summary = (
        "Frontend Software Engineer with 3+ years delivering mobile-first React & TypeScript applications, "
        "reusable design systems, and measurable Core Web Vitals gains. Proven track record shipping bilingual "
        "EN/BM experiences and automated Playwright regression suites across cross-functional product squads."
    )
    grab_tailored_data.experience[0].bullets = [
        "Engineered high-traffic merchant onboarding and checkout web flows in React, TypeScript, and Tailwind CSS serving [N daily users].",
        "Slashed mobile dashboard LCP by 38% via route-level code splitting, asset optimization, and Core Web Vitals monitoring.",
        "Co-architected a reusable UI component library adopted by 4 product squads, cutting duplicate UI code by [X%].",
    ]
    grab_tailored_resume = Resume(
        title="Aisyah Rahman — Grab Frontend Developer",
        is_base=False,
        workspace_id=grab_ws.id,
        template_id="modern",
        language="en",
        content_json=grab_tailored_data.model_dump_json(),
    )
    db.add(grab_tailored_resume)
    db.flush()

    grab_ats = ATSReport(
        overall_score=86,
        breakdown=ATSScoreBreakdown(
            keyword_match=84,
            experience_alignment=90,
            impact_metrics=81,
            formatting_clarity=92,
        ),
        matched_keywords=[
            "React", "TypeScript", "Core Web Vitals", "LCP", "Design Systems",
            "Playwright", "Jest", "REST APIs", "Tailwind CSS", "Mobile-First", "Bilingual EN/BM",
        ],
        missing_keywords=["GraphQL", "A/B Experimentation", "CLS Optimization", "State Management (Redux/Zustand)"],
        bullet_suggestions=[
            BulletSuggestion(
                section="experience",
                item_label="Kinetix Digital — Merchant Flows",
                original="Built and maintained customer-facing checkout and merchant onboarding flows in React, TypeScript, and Tailwind CSS.",
                suggested="Engineered mobile-first merchant onboarding and checkout flows in React & TypeScript serving [N daily users], improving completion rate by [X%].",
                reason="Adds scale and conversion outcome placeholders aligned with Grab's high-traffic merchant platform.",
            ),
            BulletSuggestion(
                section="experience",
                item_label="Kinetix Digital — Design System",
                original="Collaborated with backend engineers and product designers to ship an internal design system adopted by 4 product squads.",
                suggested="Co-architected an accessible React/TypeScript component library adopted by 4 squads, accelerating feature delivery by [X%].",
                reason="Highlights accessibility and delivery velocity explicitly requested in the JD.",
            ),
        ],
        summary_feedback=(
            "Strong match for Grab's Frontend Developer role. Your Core Web Vitals optimization, Playwright testing, "
            "and bilingual EN/BM experience align closely; consider highlighting state management and adding scale metrics."
        ),
        detected_language="en",
    )

    grab_ws.tailored_resume_id = grab_tailored_resume.id
    grab_ws.ats_score = grab_ats.overall_score
    grab_ws.ats_report_json = grab_ats.model_dump_json()

    grab_cl = CoverLetter(
        workspace_id=grab_ws.id,
        resume_id=grab_tailored_resume.id,
        tone="confident",
        language="en",
        subject="Application: Frontend Developer — Aisyah Rahman",
        body=(
            "Dear Grab Hiring Team,\n\n"
            "I am excited to apply for the Frontend Developer role in Kuala Lumpur. Over the past three years building "
            "merchant-facing web applications at Kinetix Digital and analytics dashboards at ByteCraft Labs, I have focused "
            "on turning complex product workflows into fast, reliable React and TypeScript experiences.\n\n"
            "At Kinetix Digital, I reduced mobile dashboard Largest Contentful Paint (LCP) by 38% through route-based "
            "code splitting and performance auditing, while partnering with designers and backend engineers to launch an "
            "internal design system adopted across four product squads. Previously at ByteCraft Labs, I introduced automated "
            "Playwright regression testing that cut pre-release QA time from two days to four hours.\n\n"
            "Outside of work, I built TransitPulse KL—a bilingual English and Bahasa Melayu rail disruption tracker tailored "
            "for Klang Valley commuters. Building for everyday Southeast Asian users resonates deeply with Grab's mission, and "
            "I would love to bring that same craft, performance mindset, and user empathy to your team.\n\n"
            "Thank you for your time and consideration. I look forward to discussing how I can contribute to Grab's web platform.\n\n"
            "Warm regards,\nAisyah Rahman"
        ),
    )
    db.add(grab_cl)

    demo_messages = [
        InterviewMessage(
            role="interviewer",
            content="Welcome Aisyah! To kick off, tell me about the 38% LCP improvement you delivered at Kinetix Digital—how did you diagnose the bottleneck and decide what to optimize first?",
            question_number=1,
        ),
        InterviewMessage(
            role="candidate",
            content="Our mobile merchant dashboard felt slow on 4G. I used Lighthouse and Chrome DevTools Performance tab, noticed huge JS bundles loading upfront, added route-based React lazy loading and compressed hero assets, and LCP dropped by 38%.",
            question_number=1,
        ),
        InterviewMessage(
            role="interviewer",
            content="Nice technical diagnosis. How did you handle building the shared design system across 4 product squads when teams had conflicting UI requirements?",
            question_number=2,
        ),
        InterviewMessage(
            role="candidate",
            content="We held a weekly sync to align on tokens and props, documented components in Storybook, and prioritized the top 10 shared primitives first so squads could migrate gradually.",
            question_number=2,
        ),
        InterviewMessage(
            role="interviewer",
            content="How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?",
            question_number=3,
        ),
        InterviewMessage(
            role="candidate",
            content="I would detect offline state, keep form drafts in localStorage so merchants don't lose input, show clear inline messages in both English and BM, and let them retry submitting when online.",
            question_number=3,
        ),
    ]
    demo_scorecard = InterviewScorecard(
        overall_score=79,
        readiness_label="Strong Foundation",
        categories=InterviewCategoryScores(
            relevance=86,
            star_structure=72,
            clarity=82,
            role_depth=78,
            communication=80,
        ),
        executive_summary=(
            "You demonstrated solid hands-on frontend instincts and real ownership of performance and design systems. "
            "To reach an 'Interview Ready' score above 85, structure behavioral stories with explicit Results and expand "
            "on accessibility details (ARIA live regions, keyboard focus) during system-design questions."
        ),
        top_strengths=[
            "Clear diagnostic workflow using Lighthouse and Chrome DevTools for the 38% LCP win.",
            "Pragmatic rollout strategy for cross-squad design system adoption.",
            "User-centric resilience thinking with localStorage draft persistence.",
        ],
        priority_improvements=[
            "Quantify business impact (e.g., merchant activation or reduced bugs) after shipping your design system.",
            "Include explicit WCAG/ARIA accessibility practices when asked about accessible form error handling.",
        ],
        question_evaluations=[
            QuestionEvaluation(
                question_number=1,
                question="Tell me about the 38% LCP improvement you delivered at Kinetix Digital—how did you diagnose the bottleneck and decide what to optimize first?",
                user_answer="Our mobile merchant dashboard felt slow on 4G. I used Lighthouse and Chrome DevTools Performance tab, noticed huge JS bundles loading upfront, added route-based React lazy loading and compressed hero assets, and LCP dropped by 38%.",
                score=84,
                strengths=["Concrete tools named", "Logical cause-to-fix progression"],
                improvements=["Mention baseline & final seconds (e.g., 4.2s to 2.6s) and ongoing monitoring"],
                model_answer=(
                    "At Kinetix Digital, merchant dashboards were lagging on mid-tier 4G devices. I profiled the page with "
                    "Lighthouse and DevTools Coverage, identifying a large monolithic bundle and unoptimized above-the-fold images. "
                    "I implemented route-based code splitting with React.lazy, preloaded critical fonts, and converted hero assets to WebP. "
                    "That brought LCP down by 38% (from [X.Xs] to [Y.Ys]) and reduced bounce rate by [Z%]."
                ),
            ),
            QuestionEvaluation(
                question_number=2,
                question="How did you handle building the shared design system across 4 product squads when teams had conflicting UI requirements?",
                user_answer="We held a weekly sync to align on tokens and props, documented components in Storybook, and prioritized the top 10 shared primitives first so squads could migrate gradually.",
                score=78,
                strengths=["Good phased rollout approach", "Clear cross-team governance"],
                improvements=["Share a concrete conflict example and measurable adoption result"],
                model_answer=(
                    "When four squads needed different table and modal behaviors, I facilitated a weekly design-eng review "
                    "to separate core design tokens from squad-specific extensions. We shipped the top 10 accessible primitives "
                    "first with Storybook docs and a deprecation guide, reaching adoption across all 4 squads in [N weeks] and "
                    "cutting UI QA bugs by [X%]."
                ),
            ),
            QuestionEvaluation(
                question_number=3,
                question="How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?",
                user_answer="I would detect offline state, keep form drafts in localStorage so merchants don't lose input, show clear inline messages in both English and BM, and let them retry submitting when online.",
                score=71,
                strengths=["Strong offline draft resilience", "Bilingual consideration"],
                improvements=["Address ARIA live regions, focus management, and idempotent retry handling"],
                model_answer=(
                    "I would combine offline resilience with strict accessibility: persist drafts safely in localStorage/IndexedDB, "
                    "listen to `online`/`offline` events to surface a polite `aria-live` banner in the user's active locale (EN or BM), "
                    "avoid color-only error indicators by pairing icons with plain text, move focus to the first invalid field on submit, "
                    "and attach an idempotency key to retries so merchants are never double-submitted."
                ),
            ),
        ],
        weak_question_prompts=[
            "How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?"
        ],
    )
    demo_interview = InterviewSession(
        workspace_id=grab_ws.id,
        resume_id=grab_tailored_resume.id,
        title="Grab Frontend — Behavioral & Tech (Demo)",
        interview_type="mixed",
        difficulty="standard",
        target_question_count=3,
        mode="text",
        language="en",
        status="completed",
        current_question_index=3,
        followup_used_for_current=False,
        messages_json=json.dumps([m.model_dump() for m in demo_messages]),
        scorecard_json=demo_scorecard.model_dump_json(),
        overall_score=demo_scorecard.overall_score,
    )
    db.add(demo_interview)

    # 3. Workspace 2: Data Analyst @ Petronas (Bahasa Melayu JD)
    petronas_jd = (
        "Jawatan: Penganalisis Data (Data Analyst) @ Petronas (Kuala Lumpur)\n\n"
        "Tanggungjawab:\n"
        "- Menjalankan analisis data perniagaan menggunakan SQL, Python (Pandas) dan papan pemuka interaktif.\n"
        "- Bekerjasama dengan pasukan produk dan pengurusan untuk mengenal pasti trend KPI serta peluang penjimatan kos.\n"
        "- Menyediakan laporan mingguan yang jelas dan mudah difahami oleh pihak berkepentingan.\n\n"
        "Kelayakan:\n"
        "- Ijazah dalam Sains Komputer, Statistik, Kejuruteraan atau bidang berkaitan.\n"
        "- Mahir dalam SQL, Excel, Python, serta visualisasi data (Power BI / Tableau / Chart.js).\n"
        "- Mempunyai kemahiran komunikasi yang kuat dalam Bahasa Melayu dan Bahasa Inggeris."
    )
    petronas_ws = JobWorkspace(
        title="Data Analyst @ Petronas",
        company="Petronas",
        role_title="Data Analyst",
        job_description=petronas_jd,
        detected_language="ms",
        base_resume_id=base_resume.id,
        status="tailored",
        is_demo=True,
    )
    db.add(petronas_ws)
    db.flush()

    petronas_tailored_data = base_resume_data.model_copy(deep=True)
    petronas_tailored_data.personal_details.notice_period = "1 bulan"
    petronas_tailored_data.languages[0].proficiency = "Bahasa Ibunda"
    petronas_tailored_data.references_on_request = False
    petronas_tailored_data.contact.headline = "Penganalisis Data & Jurutera Web | SQL, Python & Visualisasi Data"
    petronas_tailored_data.summary = (
        "Graduan Sains Komputer (PNGK 3.81) dengan pengalaman lebih 3 tahun membangunkan papan pemuka analitik, "
        "menulis pertanyaan SQL dan skrip Python (Pandas), serta membentangkan laporan KPI mingguan kepada pihak "
        "pengurusan. Fasih berkomunikasi dalam Bahasa Melayu dan Bahasa Inggeris."
    )
    petronas_tailored_resume = Resume(
        title="Aisyah Rahman — Petronas Penganalisis Data (BM)",
        is_base=False,
        workspace_id=petronas_ws.id,
        template_id="classic",
        language="ms",
        content_json=petronas_tailored_data.model_dump_json(),
    )
    db.add(petronas_tailored_resume)
    db.flush()

    petronas_ats = ATSReport(
        overall_score=78,
        breakdown=ATSScoreBreakdown(
            keyword_match=75,
            experience_alignment=76,
            impact_metrics=79,
            formatting_clarity=86,
        ),
        matched_keywords=["SQL", "Python", "Pandas", "Analisis Data", "KPI", "Bahasa Melayu", "Sains Komputer", "Chart.js"],
        missing_keywords=["Power BI", "Tableau", "Pemodelan Statistik", "ETL Pipeline"],
        bullet_suggestions=[
            BulletSuggestion(
                section="experience",
                item_label="ByteCraft Labs — Laporan KPI",
                original="Authored SQL queries and weekly KPI spreadsheets supporting executive pricing reviews.",
                suggested="Menulis pertanyaan SQL dan laporan KPI mingguan untuk semakan harga eksekutif bagi [N cawangan], mempercepatkan keputusan perniagaan sebanyak [X%].",
                reason="Menyelaraskan bahasa dengan iklan jawatan BM dan menekankan impak keputusan perniagaan.",
            )
        ],
        summary_feedback=(
            "Profil anda mempunyai asas teknikal SQL, Python dan visualisasi data yang baik untuk jawatan di Petronas. "
            "Pertimbangkan untuk menonjolkan pengalaman dengan alat BI seperti Power BI atau Tableau jika pernah digunakan."
        ),
        detected_language="ms",
    )
    petronas_ws.tailored_resume_id = petronas_tailored_resume.id
    petronas_ws.ats_score = petronas_ats.overall_score
    petronas_ws.ats_report_json = petronas_ats.model_dump_json()

    petronas_cl = CoverLetter(
        workspace_id=petronas_ws.id,
        resume_id=petronas_tailored_resume.id,
        tone="professional",
        language="ms",
        subject="Permohonan Jawatan: Penganalisis Data — Aisyah Rahman",
        body=(
            "Tuan/Puan Pengurus Pengambilan Petronas,\n\n"
            "Dengan sukacitanya saya mengemukakan permohonan bagi jawatan Penganalisis Data di Kuala Lumpur. "
            "Sebagai graduan Ijazah Sarjana Muda Sains Komputer daripada Universiti Malaya (PNGK 3.81) dengan pengalaman "
            "dalam SQL, Python (Pandas) dan pembangunan papan pemuka analitik, saya berhasrat menyumbang kepakaran data "
            "kepada pasukan Petronas.\n\n"
            "Di ByteCraft Labs, saya membangunkan papan pemuka prestasi untuk pelanggan SME serta menyediakan pertanyaan SQL "
            "dan laporan KPI mingguan bagi menyokong semakan harga pihak pengurusan. Selain itu, projek RetailInsight BI "
            "yang saya bangunkan membolehkan pemilik perniagaan memantau trend jualan bermusim dan tingkah laku pelanggan "
            "dengan lebih jelas.\n\n"
            "Saya teruja untuk membawa ketelitian analisis serta kemahiran komunikasi dwibahasa saya bagi menyokong "
            "inisiatif penjimatan kos dan pembuatan keputusan berasaskan data di Petronas. Terima kasih atas masa dan "
            "pertimbangan pihak tuan/puan.\n\n"
            "Yang benar,\nAisyah Rahman"
        ),
    )
    db.add(petronas_cl)

    db.commit()
    return {
        "already_seeded": False,
        "base_resume_id": base_resume.id,
        "workspace_ids": [grab_ws.id, petronas_ws.id],
        "message": "Sample demo data loaded (Aisyah Rahman + Grab EN & Petronas BM workspaces).",
    }
