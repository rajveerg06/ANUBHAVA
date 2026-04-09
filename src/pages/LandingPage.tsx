import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Video, Calendar, MessageCircle } from 'lucide-react';
import FeaturedLiveSessions from '@/components/live/FeaturedLiveSessions';
import spiritualHero from '@/assets/spiritual-hero.jpg';
import logo from '@/assets/AnubhavaMandapa_Logo.svg';

const LandingPage = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen w-full bg-gradient-divine">
      {/* Navigation Bar */}
      <nav className="absolute top-0 left-0 right-0 z-50 bg-black/30 backdrop-blur-sm border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <button 
            onClick={() => navigate('/')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer focus:outline-none"
            aria-label="Go to home"
          >
            <img src={logo} alt="Anubhava Mantapa" className="h-10 w-auto" />
            <span className="text-white font-semibold text-lg hidden sm:inline">Anubhava Mantapa</span>
          </button>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button variant="hero" size="sm">
                Login
              </Button>
            </Link>
            <Link to="/admin-login">
              <Button variant="hero" size="sm">
                Admin Login
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative h-screen flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{
          backgroundImage: `url(${spiritualHero})`
        }}>
          <div className="absolute inset-0 bg-black/50" />
        </div>
        
        <div className="relative z-10 text-center text-white max-w-5xl mx-auto px-6">
          <div className="mb-8">
            <div className="text-lg md:text-xl text-primary-glow font-medium mb-4 tracking-wide">
              ॐ शान्ति शान्ति शान्तिः ॐ
            </div>
            <div className="flex justify-center mb-6">
              <button
                onClick={() => navigate('/')}
                className="hover:opacity-80 transition-opacity cursor-pointer focus:outline-none"
                aria-label="Go to home"
              >
                <img src={logo} alt="Anubhava Mantapa" className="h-32 md:h-48 w-auto drop-shadow-2xl" />
              </button>
            </div>
            <h1 className="text-6xl md:text-8xl font-bold mb-6 bg-gradient-sunrise bg-clip-text text-transparent leading-tight">
              Anubhava Mantapa
            </h1>
            <div className="w-24 h-1 bg-gradient-sunrise mx-auto mb-6"></div>
          </div>
          
          <p className="text-2xl md:text-3xl mb-8 text-white/95 font-light">Connect with spiritual wisdom through moderated sessions with revered swamis</p>
          <p className="text-lg md:text-xl mb-12 text-white/80 max-w-3xl mx-auto leading-relaxed">
            Seek guidance on life's deepest questions, join live satsangs, and deepen your spiritual journey 
            with ancient teachings from Vachanas, Bhagavad Gita, Upanishads, and sacred scriptures.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link to="/auth">
              <Button variant="hero" size="lg" className="text-lg px-10 py-4 min-w-[200px]">
                🙏 Join as Devotee
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Sacred Quote Section */}
      <section className="py-16 px-6 bg-card">
        <div className="max-w-4xl mx-auto text-center">
          <blockquote className="text-2xl md:text-3xl font-light text-foreground italic mb-6 leading-relaxed">
            "आत्मानं विद्धि" - Know thyself
          </blockquote>
          <p className="text-lg text-muted-foreground">
            The eternal quest for self-realization begins with a single question, guided by the wisdom of enlightened masters.
          </p>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <h2 className="text-5xl font-bold text-foreground mb-6">
              Spiritual Guidance Made Accessible
            </h2>
            <div className="w-32 h-1 bg-gradient-sunrise mx-auto mb-6"></div>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              Experience the profound wisdom of traditional spiritual teachings through modern technology, 
              bridging ancient knowledge with contemporary accessibility.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
            <Card className="shadow-divine hover:shadow-sacred transition-sacred group cursor-pointer">
              <CardHeader className="text-center pb-8">
                <div className="mx-auto mb-6 p-4 bg-gradient-sunrise rounded-full w-20 h-20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <MessageCircle className="h-10 w-10 text-white" />
                </div>
                <CardTitle className="text-xl mb-3">Ask Sacred Questions</CardTitle>
                <CardDescription className="text-base leading-relaxed">
                  Submit your deepest spiritual and life questions to our AI moderator, ensuring meaningful dialogue with enlightened swamis
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="shadow-divine hover:shadow-sacred transition-sacred group cursor-pointer">
              <CardHeader className="text-center pb-8">
                <div className="mx-auto mb-6 p-4 bg-gradient-sunrise rounded-full w-20 h-20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <Video className="h-10 w-10 text-white" />
                </div>
                <CardTitle className="text-xl mb-3">Live Spiritual Sessions</CardTitle>
                <CardDescription className="text-base leading-relaxed">
                  Join immersive video conferences with revered swamis for real-time spiritual discussions and personal guidance
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="shadow-divine hover:shadow-sacred transition-sacred group cursor-pointer">
              <CardHeader className="text-center pb-8">
                <div className="mx-auto mb-6 p-4 bg-gradient-sunrise rounded-full w-20 h-20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <Calendar className="h-10 w-10 text-white" />
                </div>
                <CardTitle className="text-xl mb-3">Sacred Satsangs</CardTitle>
                <CardDescription className="text-base leading-relaxed">
                  Book personal consultations or join group spiritual sessions, creating a community of seekers on the path
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="shadow-divine hover:shadow-sacred transition-sacred group cursor-pointer">
              <CardHeader className="text-center pb-8">
                <div className="mx-auto mb-6 p-4 bg-gradient-sunrise rounded-full w-20 h-20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <Users className="h-10 w-10 text-white" />
                </div>
                <CardTitle className="text-xl mb-3">AI Wisdom Filtering</CardTitle>
                <CardDescription className="text-base leading-relaxed">
                  Intelligent question filtering and scripture assistance ensure focused, meaningful spiritual discussions
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="py-20 px-6 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            <div className="space-y-3">
              <div className="text-4xl md:text-5xl font-bold text-primary">10,000+</div>
              <div className="text-lg text-muted-foreground">Spiritual Seekers</div>
            </div>
            <div className="space-y-3">
              <div className="text-4xl md:text-5xl font-bold text-primary">500+</div>
              <div className="text-lg text-muted-foreground">Enlightened Swamis</div>
            </div>
            <div className="space-y-3">
              <div className="text-4xl md:text-5xl font-bold text-primary">50,000+</div>
              <div className="text-lg text-muted-foreground">Questions Answered</div>
            </div>
            <div className="space-y-3">
              <div className="text-4xl md:text-5xl font-bold text-primary">1,000+</div>
              <div className="text-lg text-muted-foreground">Live Sessions</div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-foreground mb-4">
              Voices of Transformation
            </h2>
            <div className="w-24 h-1 bg-gradient-sunrise mx-auto mb-6"></div>
            <p className="text-xl text-muted-foreground">
              Hear from devotees whose lives have been touched by divine wisdom
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <Card className="shadow-divine p-6">
              <CardContent className="pt-6">
                <div className="mb-4">
                  <div className="text-4xl text-primary mb-4">"</div>
                  <p className="text-muted-foreground italic leading-relaxed">
                    The guidance I received helped me find peace during my darkest moments. 
                    The swamis here truly embody divine wisdom.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-sunrise rounded-full flex items-center justify-center text-white font-bold">
                    P
                  </div>
                  <div>
                    <div className="font-semibold">Priya Sharma</div>
                    <div className="text-sm text-muted-foreground">Devotee since 2023</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-divine p-6">
              <CardContent className="pt-6">
                <div className="mb-4">
                  <div className="text-4xl text-primary mb-4">"</div>
                  <p className="text-muted-foreground italic leading-relaxed">
                    The AI moderation ensures every question reaches the right teacher. 
                    It's like having a spiritual concierge guiding your journey.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-sunrise rounded-full flex items-center justify-center text-white font-bold">
                    R
                  </div>
                  <div>
                    <div className="font-semibold">Rajesh Kumar</div>
                    <div className="text-sm text-muted-foreground">Seeker & Student</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-divine p-6">
              <CardContent className="pt-6">
                <div className="mb-4">
                  <div className="text-4xl text-primary mb-4">"</div>
                  <p className="text-muted-foreground italic leading-relaxed">
                    Being able to connect with devotees worldwide while maintaining 
                    the sanctity of our teachings is truly revolutionary.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-sunrise rounded-full flex items-center justify-center text-white font-bold">
                    S
                  </div>
                  <div>
                    <div className="font-semibold">Swami Anandananda</div>
                    <div className="text-sm text-muted-foreground">Spiritual Teacher</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Featured Live Sessions */}
      <section className="py-24 px-6 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <FeaturedLiveSessions />
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-foreground mb-4">
              Your Spiritual Journey in 3 Steps
            </h2>
            <div className="w-24 h-1 bg-gradient-sunrise mx-auto mb-6"></div>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            <div className="text-center">
              <div className="mx-auto mb-6 w-16 h-16 bg-gradient-sunrise rounded-full flex items-center justify-center text-white text-2xl font-bold">
                1
              </div>
              <h3 className="text-xl font-semibold mb-4">Ask Your Question</h3>
              <p className="text-muted-foreground leading-relaxed">
                Submit your spiritual inquiry through our AI moderator, which ensures your question 
                reaches the most appropriate swami for guidance.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto mb-6 w-16 h-16 bg-gradient-sunrise rounded-full flex items-center justify-center text-white text-2xl font-bold">
                2
              </div>
              <h3 className="text-xl font-semibold mb-4">Join Live Session</h3>
              <p className="text-muted-foreground leading-relaxed">
                Connect in real-time with enlightened teachers through video sessions, 
                experiencing the warmth of personal guidance.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto mb-6 w-16 h-16 bg-gradient-sunrise rounded-full flex items-center justify-center text-white text-2xl font-bold">
                3
              </div>
              <h3 className="text-xl font-semibold mb-4">Transform & Grow</h3>
              <p className="text-muted-foreground leading-relaxed">
                Apply the wisdom received to your daily life, joining a community 
                of seekers on the path to self-realization.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-24 px-6 bg-gradient-sacred relative overflow-hidden">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <h2 className="text-5xl md:text-6xl font-bold text-white mb-8 leading-tight">
            Begin Your Sacred Journey Today
          </h2>
          <div className="w-32 h-1 bg-white/50 mx-auto mb-8"></div>
          <p className="text-xl md:text-2xl text-white/90 mb-12 max-w-3xl mx-auto leading-relaxed">
            Join thousands of devotees seeking wisdom and guidance from experienced spiritual teachers. 
            Your path to enlightenment starts with a single step.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
            <Link to="/auth">
              <Button variant="hero" size="lg" className="text-lg px-12 py-4 bg-white text-primary hover:bg-white/90 min-w-[250px]">
                Start Your Journey
              </Button>
            </Link>
          </div>
          
          <div className="mt-12 text-white/70 text-sm">
            ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॐ<br />
            May all beings be happy, may all beings be free from illness
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
