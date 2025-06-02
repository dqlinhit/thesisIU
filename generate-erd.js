
const fs = require('fs');

// ERD generation using Mermaid syntax
const erdContent = `
erDiagram
    users {
        serial id PK
        text username UK
        text password
        text role
    }
    
    projects {
        serial id PK
        text name
        text description
        integer owner_id FK
    }
    
    sprints {
        serial id PK
        text name
        timestamp start_date
        timestamp end_date
        text goal
        integer capacity
        integer velocity
        text status
        boolean locked
        integer project_id FK
    }
    
    tasks {
        serial id PK
        text title
        text description
        text status
        text priority
        integer project_id FK
        integer assignee_id FK
        integer story_points
        integer sprint_id FK
        timestamp due_date
        timestamp completed_at
    }
    
    project_developers {
        integer project_id FK
        integer developer_id FK
    }
    
    comments {
        serial id PK
        text content
        integer task_id FK
        integer author_id FK
        timestamp created_at
        timestamp updated_at
    }
    
    notifications {
        serial id PK
        text type
        text content
        integer recipient_id FK
        integer sender_id FK
        integer task_id FK
        integer comment_id FK
        boolean read
        timestamp created_at
    }

    users ||--o{ projects : owns
    users ||--o{ project_developers : develops
    users ||--o{ tasks : assigned_to
    users ||--o{ comments : writes
    users ||--o{ notifications : receives
    users ||--o{ notifications : sends
    
    projects ||--o{ sprints : contains
    projects ||--o{ tasks : has
    projects ||--o{ project_developers : includes
    
    sprints ||--o{ tasks : contains
    
    tasks ||--o{ comments : has
    tasks ||--o{ notifications : references
    
    comments ||--o{ notifications : triggers
`;

// Save the Mermaid ERD content
fs.writeFileSync('database-erd.mmd', erdContent);

console.log('ERD file generated: database-erd.mmd');
console.log('To view the ERD:');
console.log('1. Copy the content from database-erd.mmd');
console.log('2. Visit https://mermaid.live/');
console.log('3. Paste the content and download as PNG/SVG');
