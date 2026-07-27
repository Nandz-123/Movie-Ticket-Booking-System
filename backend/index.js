const express = require("express");
const app = express();
const port = 3000;
const { z } = require("zod");

app.use(express.json());


const db = {
  users: [],
  movies: [
    {
      id:1,
      title:"Inception",
      genre:"Sci-Fi",
      duration:148,
      shows: [
        {
          showId:101,
          time:"10:00 AM",
          pricePerSeat:200,
          availableSeats:50
        },
        {
          showId:102,
          time:"2:00 PM",
          pricePerSeat:250,
          availableSeats:50
        },
        {
          showId:103,
          time:"6:00 PM",
          pricePerSeat:300,
          availableSeats:50
        }
      ]
    },
    {
      id:2,
      title:"The Dark Knight",
      genre:"Action",
      duration:152,
      shows: [
        {
          showId:201,
          time:"11:00 AM",
          pricePerSeat:200,
          availableSeats:50
        },
        {
          showId:202,
          time:"3:00 PM",
          pricePerSeat:250,
          availableSeats:50
        },
        {
          showId:203,
          time:"7:00 PM",
          pricePerSeat:300,
          availableSeats:50
        }
      ]
    },
    {
      id:3,
      title:"Interstellar",
      genre:"Sci-Fi",
      duration:169,
      shows: [
        {
          showId:301,
          time:"12:00 PM",
          pricePerSeat:250,
          availableSeats:50
        },
        {
          showId:302,
          time:"5:00 PM",
          pricePerSeat:300,
          availableSeats:50
        }
      ]
    }
  ]
}

const signupSchema = z.object({
  username: z.string(),
  password: z.string(),
  email: z.string().email()
});

const signinSchema = z.object({
    username: z.string(),
    password: z.string()
});

const bookingSchema = z.object({
  movieId: z.number(),
  showId: z.number(),
  seats: z.number().positive()
});

const updateBookingSchema = z.object({
  seats: z.number().positive()
});


function auth(req, res, next) {
  const token = req.headers.authorization;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized"
    });
  }

  const user = db.users.find(u => u.token === token);

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized"
    });
  }

  req.user = user;
  next();
}

app.post("/signup" , (req,res) => {
  const result = signupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid input"
    });
  }

  const { username, password, email } = result.data;

  if (db.users.filter((user) => user.email === email).length == 1) {
    return res.status(409).json({
      success: false,
      message: "User already exists"
    });
  }

  const user = {
    id: db.users.length + 1,
    username,
    password,
    email,
    token: null,
    bookings: []
  };

  db.users.push(user);
    res.status(201).json({
        "success": true,
        "message": "User created successfully",
        "userId": user.id
    })
})

app.get('/users', (req, res) => {
    res.json({
        success: true,
        data: db.users,
        message: "Users fetched successfully"
    })
})

app.post("/signin", (req, res) => {
    const result = signinSchema.safeParse(req.body)
     if (!result.success) {
    return res.status(400).json(result.error);
  }

  const user = db.users.find( u =>
      u.username === req.body.username &&
      u.password === req.body.password
  );

  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Invalid credentials"
    });
  }

  const token = Math.random().toString();
  user.token = token;

  res.status(200).json({
    success: true,
    message: "Signin successful",
    token
  });
});


app.get("/movies", (req, res) => {
  res.status(200).json({
    success: true,
    movies: db.movies
  });
});

app.get("/movies/:movieId", (req, res) => {
  const movieId = parseInt(req.params.movieId);
  const movie = db.movies.find((item) => item.id === movieId);

  if (!movie) {
    return res.status(404).json({
      success: false,
      message: "Movie not found"
    });
  }
  
    res.status(200).json({
        success: true,
        movie,
        message: "Movie fetched succesfully"
  });
});

app.get("/movies/:movieId/shows", (req, res) => {
  const movie = db.movies.find(m => m.id == req.params.movieId);

  if (!movie) {
    return res.status(404).json({
      success: false,
      message: "Movie not found"
    });
  }

  res.json(movie.shows);
});

let bookingId = 1001;

app.post("/bookings/:userId", auth, (req, res) => {

  const result = bookingSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid input"
    });
  }

  const { movieId, showId, seats } = req.body;

  // Validate movie
  const movie = db.movies.find(
    movie => movie.id === movieId
  );

  if (!movie) {
    return res.status(404).json({
      success: false,
      message: "Movie not found"
    });
  }

  // Validate show
  const show = movie.shows.find(
    show => show.showId === showId
  );

  if (!show) {
    return res.status(404).json({
      success: false,
      message: "Show not found"
    });
  }

  // Validate seat count
  if (seats <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid seat count"
    });
  }

  // Check seat availability
  if (show.availableSeats < seats) {
    return res.status(400).json({
      success: false,
      message: "Not enough seats available"
    });
  }

  // Find logged in user
  const user = db.users.find(
    user => user.id == req.params.userId
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found"
    });
  }

  // Prevent accessing another user's bookings
  if (user.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  // Update available seats
  show.availableSeats -= seats;

  const totalAmount =
    seats * show.pricePerSeat;

  const booking = {
    bookingId: bookingId++,
    movieId,
    showId,
    seats,
    totalAmount,
    status: "confirmed",
    bookingDate: new Date()
      .toISOString()
      .split("T")[0]
  };

  user.bookings.push(booking);

  res.status(201).json({
    success: true,
    message: "Booking successful",
    bookingId: booking.bookingId,
    movieTitle: movie.title,
    showTime: show.time,
    seats: booking.seats,
    totalAmount: booking.totalAmount
  });

});

app.get("/bookings/:userId", auth, (req, res) => {

  if (req.user.id != req.params.userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  res.status(200).json({
    success: true,
    bookings: req.user.bookings
  });

});
    

app.get("/bookings/:userId/:bookingId", auth, (req, res) => {

  // User can only access their own bookings
  if (req.user.id != req.params.userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  const booking = req.user.bookings.find(
    b => b.bookingId == req.params.bookingId
  );

  if (!booking) {
    return res.status(404).json({
      success: false,
      message: "Booking not found"
    });
  }

  res.status(200).json({
    success: true,
    booking
  });

});

app.put("/bookings/:userId/:bookingId", auth, (req, res) => {

  // User can only update their own bookings
  if (req.user.id != req.params.userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  const booking = req.user.bookings.find(
    b => b.bookingId == req.params.bookingId
  );

  if (!booking) {
    return res.status(404).json({
      success: false,
      message: "Booking not found"
    });
  }

  if (booking.status === "cancelled") {
    return res.status(400).json({
      success: false,
      message: "Cannot update a cancelled booking"
    });
  }

  const newSeats = Number(req.body.seats);

  if (newSeats <= booking.seats) {
    return res.status(400).json({
      success: false,
      message: "Only increasing seats is allowed"
    });
  }

  const additionalSeats = newSeats - booking.seats;

  const movie = db.movies.find(
    m => m.id === booking.movieId
  );

  const show = movie.shows.find(
    s => s.showId === booking.showId
  );

  if (show.availableSeats < additionalSeats) {
    return res.status(400).json({
      success: false,
      message: "Not enough seats available"
    });
  }

  // Reduce available seats
  show.availableSeats -= additionalSeats;

  // Update booking
  booking.seats = newSeats;
  booking.totalAmount =
    newSeats * show.pricePerSeat;

  res.status(200).json({
    success: true,
    message: "Booking updated successfully",
    bookingId: booking.bookingId,
    seats: booking.seats,
    totalAmount: booking.totalAmount
  });

});

app.delete("/bookings/:userId/:bookingId", auth, (req, res) => {

  // User can cancel only their own booking
  if (req.user.id != req.params.userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  const booking = req.user.bookings.find(
    b => b.bookingId == req.params.bookingId
  );

  if (!booking) {
    return res.status(404).json({
      success: false,
      message: "Booking not found"
    });
  }

  if (booking.status === "cancelled") {
    return res.status(400).json({
      success: false,
      message: "Booking already cancelled"
    });
  }

  const movie = db.movies.find(
    m => m.id === booking.movieId
  );

  const show = movie.shows.find(
    s => s.showId === booking.showId
  );

  // Restore seats
  show.availableSeats += booking.seats;

  // Change status
  booking.status = "cancelled";

  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully"
  });

});

app.get("/summary/:userId", auth, (req, res) => {

  // User can access only their own summary
  if (req.user.id != req.params.userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden"
    });
  }

  const bookings = req.user.bookings;

  const confirmedBookings = bookings.filter(
    booking => booking.status === "confirmed"
  );

  const cancelledBookings = bookings.filter(
    booking => booking.status === "cancelled"
  );

  const totalAmountSpent = confirmedBookings.reduce(
    (sum, booking) => sum + booking.totalAmount,
    0
  );

  const totalSeatsBooked = confirmedBookings.reduce(
    (sum, booking) => sum + booking.seats,
    0
  );

  res.status(200).json({
    userId: req.user.id,
    username: req.user.username,
    totalBookings: bookings.length,
    totalAmountSpent,
    confirmedBookings: confirmedBookings.length,
    cancelledBookings: cancelledBookings.length,
    totalSeatsBooked
  });

});


app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});