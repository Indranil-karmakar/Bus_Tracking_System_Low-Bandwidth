import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  Bus,
  Navigation,
  Users,
  TrendingUp,
  Shield,
  Smartphone,
  Wifi,
  CheckCircle,
  ArrowRight,
  Star,
  Phone,
  Mail,
  Globe
} from "lucide-react";


// Feature Card Component
function FeatureCard({ icon: Icon, title, description, link, color, delay = 0 }) {
  const colorClasses = {
    blue: {
      bg: "bg-gradient-to-br from-blue-50 to-blue-100",
      border: "border-blue-200",
      text: "text-blue-800",
      desc: "text-blue-700",
      icon: "text-blue-600",
      button: "bg-blue-600 hover:bg-blue-700"
    },
    purple: {
      bg: "bg-gradient-to-br from-purple-50 to-purple-100",
      border: "border-purple-200",
      text: "text-purple-800",
      desc: "text-purple-700",
      icon: "text-purple-600",
      button: "bg-purple-600 hover:bg-purple-700"
    },
    green: {
      bg: "bg-gradient-to-br from-green-50 to-green-100",
      border: "border-green-200",
      text: "text-green-800",
      desc: "text-green-700",
      icon: "text-green-600",
      button: "bg-green-600 hover:bg-green-700"
    }
  };

  const classes = colorClasses[color] || colorClasses.blue;

  return (
    <Link
      to={link}
      className={`${classes.bg} rounded-2xl shadow-lg p-8 border-2 ${classes.border} hover:shadow-xl hover:-translate-y-2 transition-all duration-300 flex flex-col group`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between mb-6">
        <div className={`p-4 rounded-2xl bg-white shadow-md group-hover:scale-110 transition-transform duration-300`}>
          <Icon className={`w-8 h-8 ${classes.icon}`} />
        </div>
        <ArrowRight className={`w-5 h-5 ${classes.icon} group-hover:translate-x-1 transition-transform duration-300`} />
      </div>

      <div className="flex-grow">
        <h3 className={`text-2xl font-bold ${classes.text} mb-3`}>
          {title}
        </h3>
        <p className={`${classes.desc} text-sm leading-relaxed mb-6`}>
          {description}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <span className={`text-sm font-medium ${classes.text}`}>
          Get Started
        </span>
        <div className={`w-8 h-8 rounded-full ${classes.button} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}>
          <ArrowRight className="w-4 h-4 text-white" />
        </div>
      </div>
    </Link>
  );
}

export default function UserPage() {
  const [showTerms, setShowTerms] = useState(false);
  const [showHowToUse, setShowHowToUse] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const features = [
    {
      icon: MapPin,
      title: "Live Bus Map",
      description: "Track buses in real-time on an interactive map. See exact locations, routes, and get live updates.",
      link: "/map",
      color: "blue",
      delay: 0
    },
    {
      icon: Clock,
      title: "Bus ETA",
      description: "Get accurate arrival times for all buses. Plan your journey with precise timing information.",
      link: "/eta",
      color: "purple",
      delay: 200
    },
    {
      icon: Bus,
      title: "Bus Details",
      description: "View complete route information, stops, schedules, and detailed bus information.",
      link: "/bus-details",
      color: "green",
      delay: 400
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-100/20 via-purple-100/20 to-pink-100/20"></div>
      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent via-white/10 to-transparent"></div>
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-200/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-200/10 rounded-full blur-3xl"></div>
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-pink-200/10 rounded-full blur-2xl"></div>
      {/* Header */}
      <div className="relative bg-white/80 backdrop-blur-sm shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                City Bus Tracker
              </h1>
              <p className="text-gray-600 mt-1 text-sm sm:text-base">
                Real-time bus tracking made simple
              </p>
            </div>
            <div className="mt-4 sm:mt-0 flex items-center space-x-3">
              <div className="flex items-center space-x-2 bg-green-100 px-3 py-2 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-green-700 font-medium">Live Tracking</span>
              </div>
              <div className="text-sm text-gray-500">
                {currentTime.toLocaleTimeString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h2 className="text-4xl sm:text-5xl font-bold text-gray-800 mb-4">
            Never Miss Your Bus Again
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Track buses in real-time, get accurate arrival times, and plan your journey with confidence.
            Our smart tracking system keeps you informed every step of the way.
          </p>
        </div>


        {/* Features Grid */}
        <div className="mb-16">

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <FeatureCard
                key={index}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
                link={feature.link}
                color={feature.color}
                delay={feature.delay}
              />
            ))}
          </div>
        </div>

        {/* Benefits Section */}
        <div className="relative bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl p-8 mb-16">
          <div className="text-center mb-8">
            <h3 className="text-3xl font-bold text-gray-800 mb-4">Why Choose Our Service?</h3>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Experience the future of public transportation with our advanced tracking technology.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Wifi className="w-8 h-8 text-blue-600" />
              </div>
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Real-time Updates</h4>
              <p className="text-gray-600 text-sm">Live tracking with instant updates every few seconds</p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Smartphone className="w-8 h-8 text-green-600" />
              </div>
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Mobile Friendly</h4>
              <p className="text-gray-600 text-sm">Optimized for all devices - phone, tablet, or desktop</p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="w-8 h-8 text-purple-600" />
              </div>
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Reliable & Secure</h4>
              <p className="text-gray-600 text-sm">Trusted by thousands of daily commuters</p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="w-8 h-8 text-orange-600" />
              </div>
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Always Improving</h4>
              <p className="text-gray-600 text-sm">Continuous updates and feature enhancements</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative bg-gray-900/95 backdrop-blur-sm text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="col-span-1 md:col-span-2">
              <h4 className="text-2xl font-bold mb-4">City Bus Tracker</h4>
              <p className="text-gray-400 mb-4 max-w-md">
                Your reliable partner for daily commuting. Track buses, plan routes, and never miss your ride again.
              </p>
              <div className="flex space-x-4">
                <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div>
              <h5 className="text-lg font-semibold mb-4">Quick Links</h5>
              <ul className="space-y-2">
                <li><Link to="/map" className="text-gray-400 hover:text-white transition-colors">Live Map</Link></li>
                <li><Link to="/eta" className="text-gray-400 hover:text-white transition-colors">Bus ETA</Link></li>
                <li><Link to="/bus-details" className="text-gray-400 hover:text-white transition-colors">Bus Details</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="text-lg font-semibold mb-4">Support</h5>
              <ul className="space-y-2">
                <li>
                  <button
                    onClick={() => setShowHowToUse(!showHowToUse)}
                    className="text-gray-400 hover:text-white transition-colors text-left"
                  >
                    How to Use
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setShowTerms(!showTerms)}
                    className="text-gray-400 hover:text-white transition-colors text-left"
                  >
                    Terms & Conditions
                  </button>
                </li>
                <li><span className="text-gray-400">Contact Support</span></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-8 pt-8 text-center">
            <p className="text-gray-400">
              © {new Date().getFullYear()} City Bus Tracker. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {showTerms && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold">Terms and Conditions</h3>
                <button
                  onClick={() => setShowTerms(false)}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="p-6 max-h-96 overflow-y-auto">
              <p className="text-gray-700 mb-4">
                Welcome to City Bus Tracker. By using this service, you agree to the following terms and conditions:
              </p>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                <li>All data is provided "as is" without warranty of any kind.</li>
                <li>Real-time bus tracking depends on third-party data sources.</li>
                <li>We are not responsible for delays or inaccuracies.</li>
                <li>Use this service for personal, non-commercial purposes only.</li>
                <li>Respect privacy and do not misuse the information provided.</li>
              </ul>
              <p className="text-gray-700 mt-4">
                For full legal details, please contact our support team.
              </p>
            </div>
          </div>
        </div>
      )}

      {showHowToUse && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-blue-600 p-6 text-white">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold">How to Use</h3>
                <button
                  onClick={() => setShowHowToUse(false)}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="p-6 max-h-96 overflow-y-auto">
              <ol className="list-decimal list-inside space-y-3 text-gray-700">
                <li>Use the "Live Bus Map" to see buses moving in real-time on the city map.</li>
                <li>Check "Bus ETA" to get estimated arrival times for your preferred bus stops.</li>
                <li>Explore "Bus Details" to view full route information and stops for any bus.</li>
                <li>Click on any option card to navigate to detailed pages.</li>
                <li>Use this dashboard on any device — it's fully responsive and mobile-friendly.</li>
              </ol>
              <p className="text-gray-700 mt-4">
                If you have questions, contact our support or check the FAQ section.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
