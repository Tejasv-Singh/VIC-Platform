-- Base VIC 4 schema
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      phone TEXT,
      is_active INTEGER DEFAULT 1,
      profile_complete INTEGER DEFAULT 0,
      avatar TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS startups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT,
      description TEXT,
      sector TEXT,
      stage TEXT DEFAULT 'Idea',
      website TEXT,
      founded_year INTEGER,
      team_size INTEGER DEFAULT 1,
      monthly_revenue REAL DEFAULT 0,
      total_funding REAL DEFAULT 0,
      customers INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Pending',
      pitch_deck_url TEXT,
      logo_url TEXT,
      cohort INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS mentors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      expertise TEXT,
      industry TEXT,
      experience_years INTEGER DEFAULT 0,
      company TEXT,
      designation TEXT,
      bio TEXT,
      is_available INTEGER DEFAULT 1,
      rating REAL DEFAULT 0,
      total_sessions INTEGER DEFAULT 0,
      linkedin_url TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS mentor_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      mentor_id INTEGER,
      user_id INTEGER,
      scheduled_at DATETIME NOT NULL,
      duration_mins INTEGER DEFAULT 60,
      platform TEXT DEFAULT 'Zoom',
      agenda TEXT,
      meeting_link TEXT,
      status TEXT DEFAULT 'Pending',
      notes TEXT,
      feedback_rating INTEGER,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS investors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      firm_name TEXT,
      investor_type TEXT,
      investment_stage TEXT,
      sectors_focus TEXT,
      min_ticket REAL DEFAULT 0,
      max_ticket REAL DEFAULT 0,
      portfolio_count INTEGER DEFAULT 0,
      city TEXT,
      bio TEXT,
      website TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS investor_connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      investor_id INTEGER,
      startup_id INTEGER,
      status TEXT DEFAULT 'Pending',
      message TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS investor_deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      investor_id INTEGER,
      startup_id INTEGER,
      stage TEXT DEFAULT 'Discovery',
      proposed_amount REAL,
      final_amount REAL,
      equity_percentage REAL,
      valuation REAL,
      notes TEXT,
      created_at DATETIME DEFAULT (datetime('now')),
      closed_at DATETIME
    );
    CREATE TABLE IF NOT EXISTS researchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      institution TEXT,
      department TEXT,
      designation TEXT,
      research_areas TEXT,
      patents_count INTEGER DEFAULT 0,
      publications_count INTEGER DEFAULT 0,
      bio TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      level TEXT DEFAULT 'Beginner',
      duration_hours REAL DEFAULT 1,
      total_lessons INTEGER DEFAULT 1,
      instructor TEXT,
      thumbnail_url TEXT,
      is_published INTEGER DEFAULT 1,
      enrolled_count INTEGER DEFAULT 0,
      rating REAL DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      course_id INTEGER,
      progress INTEGER DEFAULT 0,
      completed_at DATETIME,
      enrolled_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      file_format TEXT,
      file_size TEXT,
      file_url TEXT,
      download_count INTEGER DEFAULT 0,
      uploaded_by INTEGER,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      event_type TEXT,
      start_date DATETIME,
      end_date DATETIME,
      location TEXT DEFAULT 'Virtual',
      is_virtual INTEGER DEFAULT 1,
      capacity INTEGER DEFAULT 100,
      registered_count INTEGER DEFAULT 0,
      speakers TEXT,
      status TEXT DEFAULT 'Upcoming',
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      event_id INTEGER,
      registered_at DATETIME DEFAULT (datetime('now')),
      attended INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS funding_schemes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      authority TEXT,
      scheme_type TEXT,
      min_amount REAL DEFAULT 0,
      max_amount REAL DEFAULT 0,
      deadline DATE,
      eligibility TEXT,
      description TEXT,
      application_url TEXT,
      status TEXT DEFAULT 'Open',
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS funding_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      scheme_id INTEGER,
      app_status TEXT DEFAULT 'Submitted',
      applied_at DATETIME DEFAULT (datetime('now')),
      notes TEXT,
      amount_applied REAL,
      amount_approved REAL
    );
    CREATE TABLE IF NOT EXISTS community_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      content TEXT NOT NULL,
      post_type TEXT DEFAULT 'update',
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS post_likes (
      user_id INTEGER,
      post_id INTEGER,
      created_at DATETIME DEFAULT (datetime('now')),
      PRIMARY KEY(user_id, post_id)
    );
    CREATE TABLE IF NOT EXISTS post_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      post_id INTEGER,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ip_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      researcher_id INTEGER,
      title TEXT NOT NULL,
      ip_type TEXT DEFAULT 'Patent',
      status TEXT DEFAULT 'Filed',
      application_number TEXT,
      filing_date DATE,
      grant_date DATE,
      description TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS technologies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      researcher_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      trl_level INTEGER DEFAULT 1,
      status TEXT DEFAULT 'Available',
      keywords TEXT,
      use_cases TEXT,
      valuation REAL,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS tech_licenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      technology_id INTEGER,
      startup_id INTEGER,
      license_type TEXT DEFAULT 'Non-Exclusive',
      royalty_rate REAL DEFAULT 0,
      upfront_fee REAL DEFAULT 0,
      duration_years INTEGER DEFAULT 5,
      terms TEXT,
      status TEXT DEFAULT 'Negotiating',
      signed_date DATE,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS problem_statements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      company_name TEXT,
      title TEXT NOT NULL,
      description TEXT,
      problem_type TEXT,
      sector TEXT,
      budget_range TEXT,
      deadline DATE,
      collaboration_type TEXT,
      status TEXT DEFAULT 'Open',
      solutions_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS problem_solutions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      problem_id INTEGER,
      startup_id INTEGER,
      researcher_id INTEGER,
      user_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      approach TEXT,
      timeline TEXT,
      budget_requested REAL,
      status TEXT DEFAULT 'Submitted',
      submitted_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      user_id INTEGER,
      service_type TEXT NOT NULL,
      title TEXT,
      description TEXT,
      priority TEXT DEFAULT 'Medium',
      status TEXT DEFAULT 'Open',
      due_date DATE,
      resolution_notes TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      evaluator_id INTEGER,
      innovation_score INTEGER DEFAULT 5,
      market_score INTEGER DEFAULT 5,
      team_score INTEGER DEFAULT 5,
      technology_score INTEGER DEFAULT 5,
      revenue_score INTEGER DEFAULT 5,
      scalability_score INTEGER DEFAULT 5,
      overall_score REAL DEFAULT 50,
      incubation_score REAL DEFAULT 50,
      readiness_score REAL DEFAULT 50,
      funding_score REAL DEFAULT 50,
      remarks TEXT,
      assessed_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      program_type TEXT,
      description TEXT,
      duration_months INTEGER DEFAULT 3,
      cohort_size INTEGER DEFAULT 20,
      current_cohort INTEGER DEFAULT 1,
      benefits TEXT,
      eligibility TEXT,
      status TEXT DEFAULT 'Active',
      start_date DATE,
      end_date DATE,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS program_enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      program_id INTEGER,
      cohort_number INTEGER DEFAULT 1,
      status TEXT DEFAULT 'Enrolled',
      enrolled_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      target_date DATE,
      completed_at DATE,
      progress INTEGER DEFAULT 0,
      is_completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS data_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_id INTEGER,
      name TEXT DEFAULT 'Primary Data Room',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS data_room_docs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_room_id INTEGER,
      category TEXT,
      title TEXT NOT NULL,
      file_name TEXT,
      file_size TEXT,
      uploaded_by INTEGER,
      view_count INTEGER DEFAULT 0,
      uploaded_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS innovation_circles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      circle_type TEXT,
      is_private INTEGER DEFAULT 0,
      created_by INTEGER,
      member_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS circle_memberships (
      circle_id INTEGER,
      user_id INTEGER,
      role TEXT DEFAULT 'Member',
      joined_at DATETIME DEFAULT (datetime('now')),
      PRIMARY KEY(circle_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT NOT NULL,
      message TEXT,
      notif_type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      link TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      ip_address TEXT,
      timestamp DATETIME DEFAULT (datetime('now'))
    );
