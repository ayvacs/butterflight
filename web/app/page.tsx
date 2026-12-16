function BrandMark() {
    return (
        <a className="brand" href="#home" aria-label="Butterflight home">
            <span className="brand-icon" aria-hidden="true">b</span>
            <span>Butterflight</span>
        </a>
    );
}

const principles = [
    {
        number: 1,
        icon: "⌂",
        tone: "lavender",
        title: "Your words stay yours.",
        description: "Your library lives on your computer as regular text files. Open the folder, back it up, move it, and sync it with the cloud services you already use.",
    },
    {
        number: 2,
        icon: "↗",
        tone: "peach",
        title: "Take your writing anywhere.",
        description: "No lock-in, no strange file format. Export your documents to any format at any time.",
    },
    {
        number: 3,
        icon: "✳",
        tone: "sage",
        title: "No AI or data harvesting.",
        description: "Butterflight does not generate, rewrite, or train on your words. Your ideas come from you, and stay that way.",
    },
];

export default function Home() {
    return (
        <main id="home">
            <header className="site-header">
                <BrandMark />
            </header>

            <section className="hero" aria-labelledby="hero-title">
                <h1 id="hero-title">
                    The future of writing<br />
                    is <em>human</em>.
                </h1>
                <p className="hero-description">
                    Human-first writing software designed to recognize and empower the next generation of creatives, so they can spend more time creating and less time dreaming.
                </p>
                <a target="_blank" className="button-primary" href="https://github.com/ayvacs/butterflight">
                    Open source on GitHub
                    <span aria-hidden="true">↗</span>
                </a>
                <p className="hero-note">Made for people. No AI, no telemetry, no Internet.</p>
            </section>

            {/*
            <section className="screenshot-section" aria-label="Butterflight app screenshot">
                <div className="screenshot-room" role="img" aria-label="Space reserved for a Butterflight screenshot" />
            </section>
            */}

            <section className="principles" aria-labelledby="principles-title">
                <div className="principles-intro">
                    <h2 id="principles-title">
                        Respects your process, <em>always</em>.
                    </h2>
                    <p>Butterflight is built to support the creative process, not harvest your data.</p>
                </div>
                <div className="principle-list">
                    {principles.map((principle) => (
                        <article className="principle" key={principle.number}>
                            <span className={`principle-icon ${principle.tone}`} aria-hidden="true">{principle.icon}</span>
                            <div className="principle-copy">
                                <h3>{principle.title}</h3>
                                <p>{principle.description}</p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="human-section">
                <h2>Your voice is the whole point.</h2>
            </section>

            <footer className="site-footer">
                <BrandMark />
                <a target="_blank" href="https://github.com/ayvacs/butterflight">Open source on GitHub <span aria-hidden="true">↗</span></a>
            </footer>
        </main>
    );
}
