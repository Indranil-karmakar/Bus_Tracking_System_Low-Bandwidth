import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { CheckCircle2, Clipboard, Clock, Search, Map } from "lucide-react";

export default function BusDetails() {
  const { routeNumber, busId } = useParams();
  const navigate = useNavigate();

  const [busData, setBusData] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // --- Fetch bus details ---
  const getBusData = async (busRoute) => {
    try {
      setLoading(true);
      // Backend API call placeholder
      // const response = await axios.get(`http://localhost:5005/api/buses/${busRoute}`);
      // setBusData(response.data);

      setBusData(null); // empty until backend ready
    } catch (error) {
      console.error("Error fetching bus details:", error);
      setBusData(null);
    } finally {
      setLoading(false);
    }
  };

  // --- Fetch suggestions (backend API placeholder) ---
  const getSuggestions = async (query) => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }

    try {
      // Backend API call placeholder
      // const response = await axios.get(`http://localhost:5005/api/buses/search?q=${query}`);
      // setSuggestions(response.data || []);

      setSuggestions([]); // empty until backend ready
    } catch (error) {
      console.error("Error fetching suggestions:", error);
      setSuggestions([]);
    }
  };

  // --- Fetch bus data when route param changes ---
  useEffect(() => {
    const identifier = routeNumber || busId;
    if (identifier) getBusData(identifier);
  }, [routeNumber, busId]);

  // --- Handle input typing ---
  const handleInputChange = (e) => {
    const value = e.target.value;
    setSearchInput(value);
    getSuggestions(value);
  };

  // --- Handle search submit ---
  const handleSearch = (e) => {
    e.preventDefault();
    if (searchInput.trim() !== "") {
      navigate(`/bus/${searchInput}`);
      getBusData(searchInput);
      setSearchInput("");
      setSuggestions([]);
    }
  };

  // --- Handle suggestion click ---
  const handleSuggestionClick = (suggestion) => {
    navigate(`/bus/${suggestion.routeNumber}`);
    getBusData(suggestion.routeNumber);
    setSearchInput("");
    setSuggestions([]);
  };

  // --- Go to MapPage for selected bus ---
  const handleOpenMap = () => {
    if (busData?.routeNumber) {
      navigate(`/map/${busData.routeNumber}`);
    } else if (searchInput.trim()) {
      navigate(`/map/${searchInput}`);
    } else {
      alert("Please select or search a bus first.");
    }
  };

  const statusClasses = {
    green: "bg-green-100 text-green-800",
    orange: "bg-orange-100 text-orange-800",
    red: "bg-red-100 text-red-800",
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        <p className="ml-4 text-gray-600">Loading Bus Details...</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-lg p-6">
        {/* --- Search Bar with Suggestions --- */}
        <form
          onSubmit={handleSearch}
          className="relative flex items-center border rounded-lg shadow-sm p-2 mb-6"
        >
          <input
            type="text"
            placeholder="Search bus number / route..."
            className="flex-1 outline-none px-2"
            value={searchInput}
            onChange={handleInputChange}
          />
          <button
            type="submit"
            className="bg-indigo-600 text-white p-2 rounded-md"
          >
            <Search size={18} />
          </button>

          {/* Suggestions Dropdown */}
          {suggestions.length > 0 && (
            <ul className="absolute top-12 left-0 w-full bg-white border rounded-lg shadow-md max-h-60 overflow-y-auto z-50">
              {suggestions.map((s, index) => (
                <li
                  key={index}
                  className="p-2 hover:bg-indigo-100 cursor-pointer"
                  onClick={() => handleSuggestionClick(s)}
                >
                  <span className="font-semibold">{s.routeNumber}</span> -{" "}
                  <span className="text-gray-600">{s.routeName}</span>
                </li>
              ))}
            </ul>
          )}
        </form>

        {/* --- If no data --- */}
        {!busData ? (
          <p className="text-gray-600">No bus details available.</p>
        ) : (
          <>
            {/* --- Header --- */}
            <div className="flex justify-between items-start mb-6 border-b pb-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-800">
                  Route {busData.routeNumber}
                </h1>
                <p className="text-lg text-gray-500">{busData.routeName}</p>
                <div className="flex items-center text-xs text-gray-500 mt-2">
                  <Clock size={14} className="mr-1" />
                  <span>Last Updated: {busData.lastUpdated}</span>
                </div>
              </div>
              <div
                className={`font-semibold py-2 px-4 rounded-full ${
                  statusClasses[busData.statusColor] || "bg-gray-200 text-gray-700"
                }`}
              >
                {busData.status}
              </div>
            </div>

            {/* --- Main Content --- */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Route Timeline */}
              <div className="md:col-span-2">
                <ol className="relative border-l-2 border-gray-200">
                  {busData.stops?.map((stop, index) => (
                    <li key={index} className="mb-8 ml-6">
                      <span
                        className={`absolute -left-[11px] flex items-center justify-center w-6 h-6 rounded-full ring-8 ring-white
                        ${stop.status === "past" ? "bg-gray-300" : ""}
                        ${stop.status === "current" ? "bg-blue-500" : ""}
                        ${stop.status === "upcoming" ? "bg-blue-200" : ""}`}
                      >
                        {stop.status === "past" && (
                          <CheckCircle2 size={16} className="text-white" />
                        )}
                      </span>
                      <div
                        className={`flex items-center justify-between p-3 rounded-lg 
                        ${
                          stop.status === "current"
                            ? "bg-blue-100 border border-blue-300"
                            : ""
                        }`}
                      >
                        <div>
                          <h3
                            className={`font-semibold ${
                              stop.status === "past"
                                ? "text-gray-400 line-through"
                                : "text-gray-900"
                            }`}
                          >
                            {stop.name}
                          </h3>
                          {stop.status === "current" && (
                            <p className="text-sm text-blue-700">Current Stop</p>
                          )}
                        </div>
                        <p
                          className={`text-sm font-medium ${
                            stop.status === "past"
                              ? "text-gray-400"
                              : "text-gray-700"
                          }`}
                        >
                          {stop.status === "past"
                            ? stop.time
                            : `ETA: ${stop.eta || "--"}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {/* Map Placeholder (clickable) */}
                <div
                  className="bg-gray-200 h-48 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-300 transition"
                  onClick={handleOpenMap}
                >
                  <Map size={28} className="text-gray-600 mb-2" />
                  <p className="text-gray-700 font-medium">
                    Open Live Map for Bus
                  </p>
                </div>

                {/* Bus Info */}
                <div>
                  <h3 className="text-lg font-semibold mb-2 text-gray-800">
                    Bus Information
                  </h3>
                  <div className="bg-gray-100 p-4 rounded-lg">
                    <div className="flex items-center">
                      <Clipboard size={20} className="text-gray-600 mr-3" />
                      <span className="text-gray-500 mr-2">Bus Number:</span>
                      <span className="font-mono text-gray-800">
                        {busData.routeNumber}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
